package com.laramadita.backend.productos.imagenes;
import static org.assertj.core.api.Assertions.*;
import java.nio.file.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
class AlmacenImagenesLocalTest {
    @TempDir Path carpeta;
    @Test void usaClavesOpacasGuardaFueraDelSqlYExcluyeDeGit()throws Exception {
        var almacen=new AlmacenImagenesLocal(carpeta.toString());
        var clave=almacen.guardar(new byte[]{1,2,3});
        assertThat(clave).matches("[a-f0-9-]+\\.jpg");
        assertThat(almacen.leer(clave)).containsExactly(1,2,3);
        assertThat(Files.readString(carpeta.resolve("productos/.gitignore"))).contains("*");
        almacen.eliminar(clave);
        assertThatThrownBy(()->almacen.leer(clave)).hasMessageContaining("No se encontró");
    }
    @Test void noPermiteSalirDelDirectorioNiLeerUnNombreAportado() {
        var almacen=new AlmacenImagenesLocal(carpeta.toString());
        for(String clave:new String[]{"../secreto.jpg","C:\\foto.jpg","foto.jpg","../../.env"}) {
            assertThatThrownBy(()->almacen.leer(clave)).hasMessageContaining("No se encontró");
            assertThatThrownBy(()->almacen.eliminar(clave)).hasMessageContaining("No se encontró");
        }
    }
}

