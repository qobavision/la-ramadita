package com.laramadita.backend.seguridad.mfa;

import com.laramadita.backend.seguridad.api.dto.*;
import com.laramadita.backend.seguridad.service.SesionAutenticadaService;
import com.laramadita.backend.usuarios.api.dto.UsuarioResponse;
import com.laramadita.backend.usuarios.model.Usuario;
import com.laramadita.backend.usuarios.repository.UsuarioRepository;
import com.laramadita.backend.shared.error.OperacionNoAutorizadaException;
import com.laramadita.backend.shared.error.RecursoNoEncontradoException;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.namedparam.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MfaService {
    private final UsuarioRepository usuarios;
    private final NamedParameterJdbcTemplate sql;
    private final MfaCripto cripto;
    private final Totp totp;
    private final QrMfa qr;
    private final SesionAutenticadaService sesiones;
    private final Clock reloj;
    public MfaService(UsuarioRepository usuarios,NamedParameterJdbcTemplate sql,MfaCripto cripto,Totp totp,
            QrMfa qr,SesionAutenticadaService sesiones,Clock reloj) {
        this.usuarios=usuarios;this.sql=sql;this.cripto=cripto;this.totp=totp;this.qr=qr;this.sesiones=sesiones;this.reloj=reloj;
    }
    @Transactional
    public PasoMfaResponse iniciar(Integer id,int versionComprobada) {
        Usuario u=usuarios.findParaMfa(id).orElseThrow(()->invalido());
        exigirActivo(u);exigirDesbloqueado(u);
        if(u.getMfaVersion()!=versionComprobada) throw invalido();
        if(!u.isMfaActivo()&&u.getMfaSecretoCifrado()==null) u.prepararMfa(cripto.cifrar(totp.secreto(),id));
        String desafio=cripto.aleatorio();Instant expira=reloj.instant().plusSeconds(300);
        var p=new MapSqlParameterSource("id",id).addValue("ahora",ahora());
        sql.update("DELETE FROM dbo.auth_desafios_mfa WHERE expira_en<:ahora OR consumido=1",p);
        sql.update("""
            DELETE FROM dbo.auth_desafios_mfa WHERE usuario_id=:id AND desafio_hash NOT IN
            (SELECT TOP(4) desafio_hash FROM dbo.auth_desafios_mfa WHERE usuario_id=:id ORDER BY expira_en DESC)
            """,p);
        p.addValue("hash",MfaCripto.hash(desafio)).addValue("version",u.getMfaVersion())
            .addValue("huella",MfaCripto.hash(u.getPasswordHash())).addValue("configurar",!u.isMfaActivo())
            .addValue("expira",LocalDateTime.ofInstant(expira,ZoneOffset.UTC));
        sql.update("""
            INSERT INTO dbo.auth_desafios_mfa(desafio_hash,usuario_id,version_mfa,password_huella,configuracion,expira_en)
            VALUES(:hash,:id,:version,:huella,:configurar,:expira)
            """,p);
        String secreto=u.isMfaActivo()?null:cripto.descifrar(u.getMfaSecretoCifrado(),id);
        return new PasoMfaResponse(u.isMfaActivo()?"VERIFICAR_2FA":"CONFIGURAR_2FA",desafio,expira,
            secreto==null?null:qr.generar(u.getUsername(),secreto),secreto);
    }
    private record Desafio(int usuario,int version,String huella,boolean configurar,LocalDateTime expira,int intentos,boolean consumido) {}
    private Desafio buscar(String hash) {
        var lista=sql.query("SELECT * FROM dbo.auth_desafios_mfa WHERE desafio_hash=:hash",Map.of("hash",hash),
            (r,i)->new Desafio(r.getInt("usuario_id"),r.getInt("version_mfa"),r.getString("password_huella"),
                r.getBoolean("configuracion"),r.getTimestamp("expira_en").toLocalDateTime(),r.getInt("intentos"),r.getBoolean("consumido")));
        if(lista.isEmpty())throw invalido();return lista.getFirst();
    }
    @Transactional(noRollbackFor={MfaInvalidoException.class,LimiteAccesoException.class})
    public LoginResponse verificar(VerificarMfaRequest request) {
        String hash=MfaCripto.hash(request.desafio());
        Desafio inicial=buscar(hash);
        Usuario u=usuarios.findParaMfa(inicial.usuario()).orElseThrow(()->invalido());
        exigirActivo(u);exigirDesbloqueado(u);
        Desafio d=buscar(hash); // Releer después del bloqueo de usuario: evita consumo concurrente.
        if(d.consumido()||!d.expira().isAfter(ahora())||d.version()!=u.getMfaVersion()
                ||!d.huella().equals(MfaCripto.hash(u.getPasswordHash()))||d.configurar()==u.isMfaActivo())
            throw invalido();
        if(d.intentos()>=5)throw new MfaInvalidoException("Se agotaron los intentos. Vuelve a iniciar sesión.");
        boolean correcto=false;long paso=-1;
        if(request.recuperacion()) {
            if(u.isMfaActivo()) {
                String codigo=normalizarRecuperacion(request.codigo());
                int usados=sql.update("""
                    UPDATE dbo.usuario_mfa_recuperacion SET usado_en=:ahora
                    WHERE usuario_id=:id AND codigo_hash=:codigo AND usado_en IS NULL
                    """,new MapSqlParameterSource("id",u.getId()).addValue("codigo",hashRecuperacion(u.getId(),codigo)).addValue("ahora",ahora()));
                correcto=usados==1;
            }
        } else {
            paso=totp.verificar(cripto.descifrar(u.getMfaSecretoCifrado(),u.getId()),request.codigo(),
                reloj.instant().getEpochSecond()/30,u.getMfaUltimoPaso());
            correcto=paso>=0;
        }
        if(!correcto) {
            sql.update("UPDATE dbo.auth_desafios_mfa SET intentos=intentos+1 WHERE desafio_hash=:hash",Map.of("hash",hash));
            u.fallarMfa(ahora());usuarios.flush();
            throw new MfaInvalidoException("Código incorrecto o ya utilizado. Revisa tu autenticador o usa otro código de recuperación.");
        }
        List<String> recuperacion=new ArrayList<>();
        if(!u.isMfaActivo()) {
            u.activarMfa(paso);
            sql.update("DELETE FROM dbo.usuario_mfa_recuperacion WHERE usuario_id=:id",Map.of("id",u.getId()));
            for(int i=0;i<10;i++) {
                String codigo=totp.recuperacion();recuperacion.add(codigo);
                sql.update("INSERT INTO dbo.usuario_mfa_recuperacion(usuario_id,codigo_hash) VALUES(:id,:codigo)",
                    Map.of("id",u.getId(),"codigo",hashRecuperacion(u.getId(),normalizarRecuperacion(codigo))));
            }
        } else if(paso>=0) u.aceptarPasoMfa(paso);
        else u.limpiarFallosMfa();
        sql.update("UPDATE dbo.auth_desafios_mfa SET consumido=1 WHERE desafio_hash=:hash",Map.of("hash",hash));
        usuarios.flush();
        return sesiones.crear(u,List.copyOf(recuperacion));
    }
    @Transactional
    public UsuarioResponse restablecer(Integer id,String actorNombre) {
        Usuario actor=usuarios.findByUsername(actorNombre).filter(a->a.puedeIniciarSesion()&&a.esAdministrador())
            .orElseThrow(()->new OperacionNoAutorizadaException("Solo Administrador puede restablecer 2FA."));
        Usuario u=usuarios.findParaMfa(id).orElseThrow(()->new RecursoNoEncontradoException("No se encontró el usuario."));
        u.restablecerMfa(actor.getId(),ahora());
        sql.update("DELETE FROM dbo.auth_desafios_mfa WHERE usuario_id=:id",Map.of("id",id));
        sql.update("DELETE FROM dbo.usuario_mfa_recuperacion WHERE usuario_id=:id",Map.of("id",id));
        usuarios.flush();
        return UsuarioResponse.de(u);
    }
    private void exigirActivo(Usuario u) { if(!u.puedeIniciarSesion())throw invalido(); }
    private void exigirDesbloqueado(Usuario u) {
        if(u.getMfaBloqueadoHasta()!=null&&u.getMfaBloqueadoHasta().isAfter(ahora()))throw new LimiteAccesoException();
        if(u.getMfaBloqueadoHasta()!=null)u.limpiarFallosMfa();
    }
    private LocalDateTime ahora() { return LocalDateTime.ofInstant(reloj.instant(),ZoneOffset.UTC).withNano(0); }
    private static MfaInvalidoException invalido() { return new MfaInvalidoException("El acceso temporal no es válido o expiró. Vuelve a iniciar sesión."); }
    public static String normalizarRecuperacion(String codigo) { return codigo.trim().toUpperCase(Locale.ROOT).replace("-","").replace(" ",""); }
    public static String hashRecuperacion(Integer usuario,String codigo) { return MfaCripto.hash(usuario+":"+codigo); }
}

