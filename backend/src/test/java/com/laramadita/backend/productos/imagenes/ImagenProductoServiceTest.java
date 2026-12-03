package com.laramadita.backend.productos.imagenes;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.laramadita.backend.productos.model.*;
import com.laramadita.backend.productos.repository.ProductoRepository;
import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.support.*;

class ImagenProductoServiceTest {
    final ProductoRepository productos=mock(ProductoRepository.class);
    final AlmacenImagenesProducto almacen=mock(AlmacenImagenesProducto.class);
    final NormalizadorImagenProducto normalizador=mock(NormalizadorImagenProducto.class);
    final ApplicationEventPublisher eventos=mock(ApplicationEventPublisher.class);
    final ImagenProductoService service=new ImagenProductoService(productos,almacen,normalizador,eventos);
    final Producto producto=new Producto("Pollo",CategoriaProducto.COMBO,AmbitoProducto.POLLERIA,BigDecimal.TEN);
    final MockMultipartFile archivo=new MockMultipartFile("archivo","foto.png","image/png",new byte[]{1});
    @BeforeEach void preparar() {
        TransactionSynchronizationManager.initSynchronization();
        producto.cambiarImagen("anterior.jpg");
        when(productos.findParaCambiarImagen(7)).thenReturn(Optional.of(producto));
        when(normalizador.normalizar(archivo)).thenReturn(new byte[]{1,2});
        when(almacen.guardar(any())).thenReturn("nueva.jpg");
    }
    @AfterEach void limpiar() { TransactionSynchronizationManager.clearSynchronization(); }
    void completar(int estado) {
        TransactionSynchronizationManager.getSynchronizations().forEach(s->s.afterCompletion(estado));
    }
    @Test void soloBorraLaFotoAnteriorSiSqlConfirmaElCambio() {
        service.guardar(7,archivo);
        verify(almacen,never()).eliminar(any());
        completar(TransactionSynchronization.STATUS_COMMITTED);
        verify(almacen).eliminar("anterior.jpg");verify(almacen,never()).eliminar("nueva.jpg");
    }
    @Test void unaReversionRetiraLaFotoNuevaYConservaLaAnterior() {
        service.guardar(7,archivo);
        completar(TransactionSynchronization.STATUS_ROLLED_BACK);
        verify(almacen).eliminar("nueva.jpg");verify(almacen,never()).eliminar("anterior.jpg");
    }
    @Test void quitarFotoRevertidaNoBorraElArchivoAnterior() {
        service.eliminar(7);
        completar(TransactionSynchronization.STATUS_ROLLED_BACK);
        verify(almacen,never()).eliminar(any());
    }
    @Test void falloDeDiscoNoCambiaLaReferenciaDelProducto() {
        when(almacen.guardar(any())).thenThrow(new IllegalStateException("Disco no disponible"));
        assertThatThrownBy(()->service.guardar(7,archivo)).isInstanceOf(IllegalStateException.class);
        assertThat(producto.getImagenClave()).isEqualTo("anterior.jpg");
        verify(productos,never()).flush();
    }
}
