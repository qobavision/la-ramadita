package com.laramadita.backend.caja.repository;
import com.laramadita.backend.caja.model.CajaPago;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.data.jpa.repository.*;
public interface CajaPagoRepository extends JpaRepository<CajaPago, Integer> {
    List<CajaPago> findByCobro_IdOrderByIdAsc(Integer cobroId);
    List<CajaPago> findBySesion_IdAndEstado(Integer sesionId, String estado);
    @Query("select coalesce(sum(p.monto),0) from CajaPago p where p.atencion.id = :id and p.estado = 'CONFIRMADO'")
    BigDecimal pagado(Integer id);
}
