package com.laramadita.backend.productos.imagenes;
import java.time.Duration;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/productos")
public class ImagenProductoController {
    private final ImagenProductoService service;
    public ImagenProductoController(ImagenProductoService service) { this.service=service; }
    @PutMapping(value="/{id}/imagen",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMINISTRADOR','SUPERVISOR')")
    public ImagenProductoService.Imagen guardar(@PathVariable Integer id,@RequestPart("archivo") MultipartFile archivo) {
        return service.guardar(id,archivo);
    }
    @DeleteMapping("/{id}/imagen")
    @PreAuthorize("hasAnyRole('ADMINISTRADOR','SUPERVISOR')")
    public ImagenProductoService.Imagen eliminar(@PathVariable Integer id) { return service.eliminar(id); }
    @GetMapping("/imagenes/{clave}")
    public ResponseEntity<byte[]> leer(@PathVariable String clave) {
        return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG)
            .cacheControl(CacheControl.maxAge(Duration.ofDays(1)).cachePublic().immutable())
            .header("X-Content-Type-Options","nosniff").body(service.leer(clave));
    }
}

