package com.laramadita.backend.productos.imagenes;
import com.laramadita.backend.shared.error.RecursoNoEncontradoException;
import java.io.IOException;
import java.nio.file.*;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name="app.archivos.productos-almacenamiento",havingValue="local",matchIfMissing=true)
public class AlmacenImagenesLocal implements AlmacenImagenesProducto {
    private final Path raiz;
    public AlmacenImagenesLocal(@Value("${app.archivos.carta-dir:datos/carta}") String directorio) {
        raiz=Path.of(directorio).toAbsolutePath().normalize().resolve("productos");
    }
    @Override public String guardar(byte[] jpeg) {
        String clave=UUID.randomUUID()+".jpg";
        try {
            Files.createDirectories(raiz);
            // Protege también una ubicación personalizada dentro de un checkout.
            try { Files.writeString(raiz.resolve(".gitignore"),"*\n",StandardOpenOption.CREATE_NEW); }
            catch(FileAlreadyExistsException existente) { }
            Files.write(ruta(clave),jpeg,StandardOpenOption.CREATE_NEW);
            return clave;
        } catch(IOException e) { throw new IllegalStateException("No se pudo guardar la imagen del producto.",e); }
    }
    @Override public byte[] leer(String clave) {
        Path archivo=ruta(clave);
        if(!Files.isRegularFile(archivo,LinkOption.NOFOLLOW_LINKS)) throw new RecursoNoEncontradoException("No se encontró la imagen.");
        try { return Files.readAllBytes(archivo); }
        catch(NoSuchFileException e) { throw new RecursoNoEncontradoException("No se encontró la imagen."); }
        catch(IOException e) { throw new IllegalStateException("No se pudo leer la imagen.",e); }
    }
    @Override public void eliminar(String clave) {
        try { Files.deleteIfExists(ruta(clave)); }
        catch(IOException e) { throw new IllegalStateException("No se pudo retirar la imagen anterior.",e); }
    }
    private Path ruta(String clave) {
        if(clave==null||!clave.matches("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\\.jpg"))
            throw new RecursoNoEncontradoException("No se encontró la imagen.");
        Path ruta=raiz.resolve(clave).normalize();
        if(!ruta.getParent().equals(raiz)) throw new RecursoNoEncontradoException("No se encontró la imagen.");
        return ruta;
    }
}

