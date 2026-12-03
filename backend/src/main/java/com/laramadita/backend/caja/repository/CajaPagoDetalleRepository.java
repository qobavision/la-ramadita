package com.laramadita.backend.caja.repository;
import com.laramadita.backend.caja.model.CajaPagoDetalle;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;
public interface CajaPagoDetalleRepository extends JpaRepository<CajaPagoDetalle, Integer> {
    boolean existsByProducto_IdAndPago_Estado(Integer detalleId, String estado);
    List<CajaPagoDetalle> findByPago_Atencion_IdAndPago_Estado(Integer atencionId, String estado);
    List<CajaPagoDetalle> findByPago_Cobro_Id(Integer cobroId);
}
