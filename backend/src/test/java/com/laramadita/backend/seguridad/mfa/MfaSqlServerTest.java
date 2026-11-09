package com.laramadita.backend.seguridad.mfa;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import com.laramadita.backend.seguridad.api.dto.*;
import com.laramadita.backend.seguridad.service.AuthService;
import com.laramadita.backend.usuarios.model.*;
import com.laramadita.backend.empleados.model.*;
import jakarta.persistence.EntityManager;
import java.time.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.*;
import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@Transactional
@Import(MfaSqlServerTest.Config.class)
class MfaSqlServerTest {
    static class Reloj extends Clock {
        final AtomicReference<Instant> valor=new AtomicReference<>(Instant.now().truncatedTo(java.time.temporal.ChronoUnit.SECONDS));
        public ZoneId getZone(){return ZoneOffset.UTC;}public Clock withZone(ZoneId zona){return this;}public Instant instant(){return valor.get();}
        void avanzar(long segundos){valor.updateAndGet(i->i.plusSeconds(segundos));}
    }
    @TestConfiguration static class Config { @Bean @Primary Reloj relojMfaPrueba(){return new Reloj();} }
    @Autowired AuthService auth;
    @Autowired MfaService mfa;
    @Autowired Totp totp;
    @Autowired MfaCripto cripto;
    @Autowired EntityManager em;
    @Autowired JdbcTemplate sql;
    @Autowired PasswordEncoder passwords;
    @Autowired WebApplicationContext contexto;
    @Autowired JsonMapper json;
    @Autowired Reloj reloj;
    Usuario trabajador,admin;MockMvc mvc;
    static final String PASSWORD="Solo-Pruebas-MFA-2026!";
    @BeforeEach void preparar() {
        trabajador=crear(RolNombre.MESERO);admin=crear(RolNombre.ADMINISTRADOR);
        mvc=MockMvcBuilders.webAppContextSetup(contexto).apply(springSecurity()).build();
    }
    Usuario crear(RolNombre nombre) {
        Cargo cargo=em.createQuery("select c from Cargo c",Cargo.class).setMaxResults(1).getSingleResult();
        Rol rol=em.createQuery("select r from Rol r where r.nombre=:n",Rol.class).setParameter("n",nombre).getSingleResult();
        Empleado e=new Empleado("MFA","Prueba",null,null,null,cargo);em.persist(e);
        Usuario u=new Usuario("mfa."+UUID.randomUUID(),passwords.encode(PASSWORD),e,rol);em.persist(u);em.flush();return u;
    }
    PasoMfaResponse empezar(Usuario u){return auth.login(new LoginRequest(u.getUsername(),PASSWORD));}
    String codigo(Usuario u){return totp.codigo(cripto.descifrar(u.getMfaSecretoCifrado(),u.getId()),reloj.instant().getEpochSecond()/30);}
    LoginResponse activar(Usuario u){
        var paso=empezar(u);return auth.verificar(new VerificarMfaRequest(paso.desafio(),codigo(u),false));
    }
    @Test void passwordCorrectoSoloEntregaConfiguracionYNoRegistraAcceso()throws Exception {
        var paso=empezar(trabajador);
        assertThat(paso.estado()).isEqualTo("CONFIGURAR_2FA");
        assertThat(paso.qr()).startsWith("data:image/png;base64,");
        assertThat(trabajador.getFechaUltimoAcceso()).isNull();assertThat(trabajador.isMfaActivo()).isFalse();
        assertThat(trabajador.getMfaSecretoCifrado()).doesNotContain(paso.claveManual());
        String cuerpo=json.writeValueAsString(paso);
        assertThat(cuerpo).doesNotContain("\"token\"");
        mvc.perform(get("/api/v1/usuarios").header("Authorization","Bearer "+paso.desafio())).andExpect(status().isUnauthorized());
    }
    @Test void apiDePasswordNoEntregaJwtNiPermiteCacheYErrorMfaTampoco()throws Exception {
        var peticion=new LoginRequest(trabajador.getUsername(),PASSWORD);
        String respuesta=mvc.perform(post("/api/v1/auth/login").contentType("application/json").content(json.writeValueAsString(peticion)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.estado").value("CONFIGURAR_2FA"))
            .andExpect(jsonPath("$.token").doesNotExist()).andExpect(header().string("Cache-Control","no-store"))
            .andReturn().getResponse().getContentAsString();
        String desafio=json.readTree(respuesta).get("desafio").asText();
        mvc.perform(post("/api/v1/auth/mfa/verificar").contentType("application/json")
            .content(json.writeValueAsString(new VerificarMfaRequest(desafio,"xxxxxx",false))))
            .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.token").doesNotExist());
    }
    @Test void configurarVerificaTotpGeneraRecuperacionHasheadaYEntregaJwt()throws Exception {
        var respuesta=activar(trabajador);
        assertThat(respuesta.token()).isNotBlank();assertThat(trabajador.isMfaActivo()).isTrue();
        assertThat(trabajador.getFechaUltimoAcceso()).isNotNull();
        assertThat(respuesta.codigosRecuperacion()).hasSize(10).doesNotHaveDuplicates();
        var hashes=sql.queryForList("select codigo_hash from usuario_mfa_recuperacion where usuario_id=?",String.class,trabajador.getId());
        assertThat(hashes).hasSize(10).doesNotContainAnyElementsOf(respuesta.codigosRecuperacion());
        mvc.perform(get("/api/v1/auth/me").header("Authorization","Bearer "+respuesta.token())).andExpect(status().isOk());
    }
    @Test void codigoIncorrectoNoEntregaSesionYConservaIntentos() {
        var paso=empezar(trabajador);
        assertThatThrownBy(()->auth.verificar(new VerificarMfaRequest(paso.desafio(),"xxxxxx",false))).isInstanceOf(MfaInvalidoException.class);
        assertThat(trabajador.isMfaActivo()).isFalse();assertThat(trabajador.getFechaUltimoAcceso()).isNull();
        assertThat(sql.queryForObject("select intentos from auth_desafios_mfa where desafio_hash=?",Integer.class,MfaCripto.hash(paso.desafio()))).isEqualTo(1);
        assertThat(trabajador.getMfaFallos()).isEqualTo(1);
    }
    @Test void loginActivoExigeSegundoFactorYRechazaTotpRepetido() {
        activar(trabajador);
        var paso=empezar(trabajador);
        assertThat(paso.estado()).isEqualTo("VERIFICAR_2FA");assertThat(paso.qr()).isNull();assertThat(paso.claveManual()).isNull();
        assertThatThrownBy(()->auth.verificar(new VerificarMfaRequest(paso.desafio(),codigo(trabajador),false))).isInstanceOf(MfaInvalidoException.class);
        reloj.avanzar(30);
        var respuesta=auth.verificar(new VerificarMfaRequest(paso.desafio(),codigo(trabajador),false));
        assertThat(respuesta.codigosRecuperacion()).isEmpty();
        assertThatThrownBy(()->auth.verificar(new VerificarMfaRequest(paso.desafio(),codigo(trabajador),false))).isInstanceOf(MfaInvalidoException.class);
    }
    @Test void recuperacionSirveUnaVezAunqueSeSoliciteOtroDesafio() {
        String recuperacion=activar(trabajador).codigosRecuperacion().getFirst();
        var paso=empezar(trabajador);
        assertThat(auth.verificar(new VerificarMfaRequest(paso.desafio(),recuperacion,true)).token()).isNotBlank();
        var otro=empezar(trabajador);
        assertThatThrownBy(()->auth.verificar(new VerificarMfaRequest(otro.desafio(),recuperacion,true))).isInstanceOf(MfaInvalidoException.class);
        assertThat(sql.queryForObject("select count(*) from usuario_mfa_recuperacion where usuario_id=? and usado_en is not null",Integer.class,trabajador.getId())).isEqualTo(1);
    }
    @Test void resetAdminRevocaJwtDesafiosYCodigosSinExponerSecretos()throws Exception {
        var trabajadorSesion=activar(trabajador);String anterior=trabajador.getMfaSecretoCifrado();
        var pendiente=empezar(trabajador);
        var adminSesion=activar(admin);
        mvc.perform(patch("/api/v1/usuarios/"+trabajador.getId()+"/mfa/restablecer").header("Authorization","Bearer "+adminSesion.token()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.mfaActivo").value(false));
        mvc.perform(get("/api/v1/auth/me").header("Authorization","Bearer "+trabajadorSesion.token())).andExpect(status().isUnauthorized());
        assertThatThrownBy(()->auth.verificar(new VerificarMfaRequest(pendiente.desafio(),"123456",false))).isInstanceOf(MfaInvalidoException.class);
        assertThat(sql.queryForObject("select count(*) from usuario_mfa_recuperacion where usuario_id=?",Integer.class,trabajador.getId())).isZero();
        var nuevo=empezar(trabajador);
        assertThat(nuevo.estado()).isEqualTo("CONFIGURAR_2FA");assertThat(trabajador.getMfaSecretoCifrado()).isNotEqualTo(anterior);
        String listado=mvc.perform(get("/api/v1/usuarios").header("Authorization","Bearer "+adminSesion.token())).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(listado).doesNotContain("mfaSecreto","claveManual","codigosRecuperacion",trabajador.getMfaSecretoCifrado());
    }
    @Test void rolesOperativosNoPuedenRestablecerElSegundoFactor()throws Exception {
        for(String rol:List.of("SUPERVISOR","MESERO","COCINA","CAJA"))
            mvc.perform(patch("/api/v1/usuarios/"+trabajador.getId()+"/mfa/restablecer").with(user(trabajador.getUsername()).roles(rol))).andExpect(status().isForbidden());
        assertThatThrownBy(()->mfa.restablecer(admin.getId(),trabajador.getUsername())).isInstanceOf(com.laramadita.backend.shared.error.OperacionNoAutorizadaException.class);
    }
    @Test void usuarioDesactivadoDuranteElDesafioNoEntra() {
        var paso=empezar(trabajador);trabajador.desactivar();em.flush();
        assertThatThrownBy(()->auth.verificar(new VerificarMfaRequest(paso.desafio(),codigo(trabajador),false))).isInstanceOf(MfaInvalidoException.class);
        assertThatThrownBy(()->empezar(trabajador)).isInstanceOf(org.springframework.security.core.AuthenticationException.class);
    }
    @Test void desafioExpiradoYCambioDePasswordInvalidanElAcceso() {
        var paso=empezar(trabajador);reloj.avanzar(301);
        assertThatThrownBy(()->auth.verificar(new VerificarMfaRequest(paso.desafio(),codigo(trabajador),false))).isInstanceOf(MfaInvalidoException.class);
        var otro=empezar(trabajador);trabajador.cambiarPassword(passwords.encode("Otra-solo-pruebas"));em.flush();
        assertThatThrownBy(()->auth.verificar(new VerificarMfaRequest(otro.desafio(),codigo(trabajador),false))).isInstanceOf(MfaInvalidoException.class);
    }
    @Test void limiteDeFallosNoSeEvadeRepitiendoLaPasswordCorrecta() {
        for(int i=0;i<8;i++) {
            var paso=empezar(trabajador);
            assertThatThrownBy(()->auth.verificar(new VerificarMfaRequest(paso.desafio(),"xxxxxx",false))).isInstanceOf(MfaInvalidoException.class);
        }
        assertThatThrownBy(()->empezar(trabajador)).isInstanceOf(LimiteAccesoException.class);
        assertThat(trabajador.getMfaFallos()).isEqualTo(8);
        reloj.avanzar(901);assertThat(empezar(trabajador).estado()).isEqualTo("CONFIGURAR_2FA");
    }
    @Test void todosLosRolesInternosConfiguranMfaSinCambiarSuRol() {
        for(RolNombre rol:RolNombre.values()) {
            Usuario u=crear(rol);var respuesta=activar(u);
            assertThat(respuesta.usuario().rol()).isEqualTo(rol.name());
        }
    }
    @Test void dtoDeAutenticacionNoImprimeCodigosNiQrEnLogs() {
        var paso=empezar(trabajador);
        assertThat(paso.toString()).doesNotContain(paso.desafio(),paso.claveManual());
        assertThat(new LoginRequest("usuario","secreto-password").toString()).doesNotContain("secreto-password");
        assertThat(new VerificarMfaRequest(paso.desafio(),"123456",false).toString()).doesNotContain("123456");
        var sesion=activar(trabajador);
        assertThat(sesion.toString()).doesNotContain(sesion.token(),sesion.codigosRecuperacion().getFirst());
    }
}

