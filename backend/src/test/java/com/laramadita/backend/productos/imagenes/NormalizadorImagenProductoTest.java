package com.laramadita.backend.productos.imagenes;
import static org.assertj.core.api.Assertions.*;
import com.laramadita.backend.shared.error.ReglaNegocioException;
import java.awt.image.BufferedImage;
import java.io.*;
import java.util.Base64;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

class NormalizadorImagenProductoTest {
    final NormalizadorImagenProducto normalizador=new NormalizadorImagenProducto();
    static byte[] png(int ancho,int alto)throws IOException {
        var bytes=new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(ancho,alto,BufferedImage.TYPE_INT_ARGB),"png",bytes);
        return bytes.toByteArray();
    }
    static MockMultipartFile archivo(String nombre,String tipo,byte[] bytes) {
        return new MockMultipartFile("archivo",nombre,tipo,bytes);
    }
    @Test void optimizaPngGrandeSinRecortarYDevuelveJpegPequeno()throws Exception {
        byte[] normal=normalizador.normalizar(archivo("FOTO.PNG","image/png",png(1600,800)));
        var imagen=ImageIO.read(new ByteArrayInputStream(normal));
        assertThat(imagen.getWidth()).isEqualTo(800);assertThat(imagen.getHeight()).isEqualTo(400);
        assertThat(normal.length).isLessThanOrEqualTo(1024*1024);
        assertThat(normal[0]&255).isEqualTo(255);assertThat(normal[1]&255).isEqualTo(216);
    }
    @Test void aceptaJpegConExtensionJpeg()throws Exception {
        var bytes=new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(10,10,BufferedImage.TYPE_INT_RGB),"jpeg",bytes);
        assertThat(normalizador.normalizar(archivo("pollo.jpeg","image/jpeg",bytes.toByteArray()))).isNotEmpty();
    }
    @Test void aceptaWebPRealConElLectorInstalado() {
        byte[] webp=Base64.getDecoder().decode("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA");
        assertThat(normalizador.normalizar(archivo("foto.webp","image/webp",webp))).isNotEmpty();
    }
    @Test void rechazaResolucionAntesDeDescomprimir()throws Exception {
        assertThatThrownBy(()->normalizador.normalizar(archivo("foto.png","image/png",png(1601,2))))
            .isInstanceOf(ReglaNegocioException.class).hasMessageContaining("1600");
    }
    @Test void rechazaTamanoVacioYMegabyteExcedido() {
        assertThatThrownBy(()->normalizador.normalizar(archivo("x.png","image/png",new byte[0]))).hasMessageContaining("Selecciona");
        assertThatThrownBy(()->normalizador.normalizar(archivo("x.png","image/png",new byte[1024*1024+1]))).hasMessageContaining("1 MB");
    }
    @Test void rechazaExtensionFalsaSvgDisfrazadoYMimeIncorrecto()throws Exception {
        byte[] png=png(5,5);
        assertThatThrownBy(()->normalizador.normalizar(archivo("foto.webp","image/webp",png))).hasMessageContaining("no coincide");
        assertThatThrownBy(()->normalizador.normalizar(archivo("foto.png","image/png","<svg onload='bad()'/>".getBytes()))).isInstanceOf(ReglaNegocioException.class);
        assertThatThrownBy(()->normalizador.normalizar(archivo("foto.png","application/octet-stream",png))).hasMessageContaining("WebP");
        assertThatThrownBy(()->normalizador.normalizar(archivo("foto.svg","image/svg+xml",png))).hasMessageContaining("WebP");
    }
    @Test void rechazaNombresConRutas()throws Exception {
        assertThatThrownBy(()->normalizador.normalizar(archivo("../pollo.png","image/png",png(2,2)))).hasMessageContaining("nombre");
        assertThatThrownBy(()->normalizador.normalizar(archivo("C:\\pollo.png","image/png",png(2,2)))).hasMessageContaining("nombre");
    }
    @Test void noConservaContenidoAgregadoDespuesDelArchivo()throws Exception {
        byte[] imagen=png(2,2),cola="CONTENIDO-NO-IMAGEN".getBytes();
        var entrada=new ByteArrayOutputStream();entrada.write(imagen);entrada.write(cola);
        assertThat(new String(normalizador.normalizar(archivo("foto.png","image/png",entrada.toByteArray())),java.nio.charset.StandardCharsets.ISO_8859_1))
            .doesNotContain("CONTENIDO-NO-IMAGEN");
    }
}

