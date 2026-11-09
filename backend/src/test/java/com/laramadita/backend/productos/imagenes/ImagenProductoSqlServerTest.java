package com.laramadita.backend.productos.imagenes;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import com.laramadita.backend.productos.api.dto.*;
import com.laramadita.backend.productos.model.*;
import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.nio.file.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.transaction.AfterTransaction;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

@SpringBootTest
@Transactional
class ImagenProductoSqlServerTest {
    private static final Path CARPETA=carpeta();
    private static Path carpeta() {
        try { return Files.createTempDirectory("ramadita-imagenes-test-"); }
        catch(java.io.IOException e) { throw new IllegalStateException(e); }
    }
    @DynamicPropertySource static void configurar(DynamicPropertyRegistry r) { r.add("app.archivos.carta-dir",CARPETA::toString); }
    @Autowired ImagenProductoService service;
    @Autowired EntityManager em;
    @Autowired WebApplicationContext contexto;
    Producto producto; MockMvc mvc;
    @BeforeEach void preparar() {
        producto=new Producto("Foto SQL "+UUID.randomUUID(),CategoriaProducto.BEBIDA,AmbitoProducto.AMBOS,BigDecimal.TEN);
        em.persist(producto);em.flush();
        mvc=MockMvcBuilders.webAppContextSetup(contexto).apply(springSecurity()).build();
    }
    @Test void laImagenSeGuardaEnProductoYSePropagaALosDtos()throws Exception {
        String url=service.guardar(producto.getId(),foto()).imagenUrl();em.flush();em.clear();
        var guardado=em.find(Producto.class,producto.getId());
        assertThat(guardado.getImagenClave()).isNotBlank();
        assertThat(ProductoResponse.de(guardado).imagenUrl()).isEqualTo(url);
        assertThat(RecetaResponse.de(guardado).imagenUrl()).isEqualTo(url);
        assertThat(CartaDetalleResponse.de(new CartaDetalle(guardado,SeccionCarta.BEBIDA,BigDecimal.TEN,EstadoProductoCarta.DISPONIBLE)).imagenUrl()).isEqualTo(url);
        assertThat(Files.exists(CARPETA.resolve("productos").resolve(guardado.getImagenClave()))).isTrue();
        assertThat(service.leer(guardado.getImagenClave())).isNotEmpty();
    }
    @Test void sirveSoloJpegRegistradoSinTokenYConCache()throws Exception {
        String url=service.guardar(producto.getId(),foto()).imagenUrl();
        mvc.perform(get("/api/v1"+url)).andExpect(status().isOk()).andExpect(content().contentType("image/jpeg"))
            .andExpect(header().string("X-Content-Type-Options","nosniff")).andExpect(header().exists("Cache-Control"));
        mvc.perform(get("/api/v1/productos/imagenes/"+UUID.randomUUID()+".jpg")).andExpect(status().isNotFound());
    }
    @Test void reemplazarYCuitarNoCambianRecetaNiCreanOtroProducto()throws Exception {
        var primera=service.guardar(producto.getId(),foto());
        var segunda=service.guardar(producto.getId(),foto());
        assertThat(segunda.imagenUrl()).isNotEqualTo(primera.imagenUrl());
        mvc.perform(get("/api/v1"+primera.imagenUrl())).andExpect(status().isNotFound());
        service.eliminar(producto.getId());
        assertThat(em.find(Producto.class,producto.getId()).getImagenClave()).isNull();
        assertThat(producto.getNombre()).startsWith("Foto SQL");
    }
    @Test void permisosDeEscrituraSeValidanEnBackend()throws Exception {
        String ruta="/api/v1/productos/"+producto.getId()+"/imagen";
        mvc.perform(multipart(ruta).file(foto()).with(r->{r.setMethod("PUT");return r;})).andExpect(status().isUnauthorized());
        for(String rol:List.of("MESERO","COCINA","CAJA")) {
            mvc.perform(multipart(ruta).file(foto()).with(r->{r.setMethod("PUT");return r;}).with(user("prueba").roles(rol))).andExpect(status().isForbidden());
            mvc.perform(delete(ruta).with(user("prueba").roles(rol))).andExpect(status().isForbidden());
        }
        for(String rol:List.of("SUPERVISOR","ADMINISTRADOR"))
            mvc.perform(multipart(ruta).file(foto()).with(r->{r.setMethod("PUT");return r;}).with(user("prueba").roles(rol))).andExpect(status().isOk());
    }
    @Test void unaImagenRechazadaConservaLaFotoAnterior()throws Exception {
        String anterior=service.guardar(producto.getId(),foto()).imagenUrl();
        mvc.perform(multipart("/api/v1/productos/"+producto.getId()+"/imagen")
            .file(NormalizadorImagenProductoTest.archivo("falsa.png","image/png","<svg/>".getBytes()))
            .with(r->{r.setMethod("PUT");return r;}).with(user("prueba").roles("SUPERVISOR"))).andExpect(status().isUnprocessableEntity());
        assertThat(em.find(Producto.class,producto.getId()).getImagenUrl()).isEqualTo(anterior);
    }
    @Test void editarDatosDeProductoNoPisaUnaFotoActualizadaDesdeOtraSesion() {
        String clave=UUID.randomUUID()+".jpg";
        // Simula una foto actualizada después de cargar los datos del formulario.
        em.createNativeQuery("update productos set imagen_clave=:clave where producto_id=:id")
            .setParameter("clave",clave).setParameter("id",producto.getId()).executeUpdate();
        producto.actualizar("Nombre actualizado "+UUID.randomUUID(),CategoriaProducto.BEBIDA,AmbitoProducto.AMBOS,BigDecimal.TEN);
        em.flush();
        assertThat(em.createNativeQuery("select imagen_clave from productos where producto_id=:id",String.class)
            .setParameter("id",producto.getId()).getSingleResult()).isEqualTo(clave);
    }
    @AfterTransaction void noQuedanArchivosDeTransaccionesRevertidas()throws Exception {
        Path fotos=CARPETA.resolve("productos");
        if(Files.exists(fotos)) try(var archivos=Files.list(fotos)) {
            assertThat(archivos.filter(p->p.getFileName().toString().endsWith(".jpg")).toList()).isEmpty();
        }
    }
    private org.springframework.mock.web.MockMultipartFile foto()throws Exception {
        return NormalizadorImagenProductoTest.archivo("foto.png","image/png",NormalizadorImagenProductoTest.png(10,10));
    }
}

