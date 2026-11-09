package com.laramadita.backend.productos.imagenes;
import com.laramadita.backend.productos.repository.ProductoRepository;
import com.laramadita.backend.shared.error.RecursoNoEncontradoException;
import org.slf4j.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.*;

@Service
public class ImagenProductoService {
    private static final Logger log=LoggerFactory.getLogger(ImagenProductoService.class);
    public record Imagen(String imagenUrl) {}
    private final ProductoRepository productos;
    private final AlmacenImagenesProducto almacen;
    private final NormalizadorImagenProducto normalizador;
    private final ApplicationEventPublisher eventos;
    public ImagenProductoService(ProductoRepository productos,AlmacenImagenesProducto almacen,
            NormalizadorImagenProducto normalizador,ApplicationEventPublisher eventos) {
        this.productos=productos;this.almacen=almacen;this.normalizador=normalizador;this.eventos=eventos;
    }
    @Transactional
    public Imagen guardar(Integer id,org.springframework.web.multipart.MultipartFile archivo) {
        byte[] jpeg=normalizador.normalizar(archivo);
        var producto=productos.findParaCambiarImagen(id).orElseThrow(()->new RecursoNoEncontradoException("No se encontró el producto."));
        String anterior=producto.getImagenClave(),nueva=almacen.guardar(jpeg);
        sincronizarArchivos(anterior,nueva);
        producto.cambiarImagen(nueva);productos.flush();
        eventos.publishEvent(new ImagenProductoActualizada());
        return new Imagen(producto.getImagenUrl());
    }
    @Transactional
    public Imagen eliminar(Integer id) {
        var producto=productos.findParaCambiarImagen(id).orElseThrow(()->new RecursoNoEncontradoException("No se encontró el producto."));
        String anterior=producto.getImagenClave();
        producto.cambiarImagen(null);productos.flush();sincronizarArchivos(anterior,null);
        eventos.publishEvent(new ImagenProductoActualizada());
        return new Imagen(null);
    }
    @Transactional(readOnly=true)
    public byte[] leer(String clave) {
        if(!productos.existsByImagenClave(clave)) throw new RecursoNoEncontradoException("No se encontró la imagen.");
        return almacen.leer(clave);
    }
    private void sincronizarArchivos(String anterior,String nueva) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCompletion(int estado) {
                String retirar=estado==STATUS_COMMITTED?anterior:nueva;
                if(retirar!=null) try { almacen.eliminar(retirar); }
                catch(RuntimeException e) { log.warn("No se pudo retirar una imagen de producto; requiere limpieza del almacenamiento.",e); }
            }
        });
    }
}

