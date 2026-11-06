package com.laramadita.backend.caja.repository;
import com.laramadita.backend.caja.model.CajaComprobante;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;
public interface CajaComprobanteRepository extends JpaRepository<CajaComprobante, Integer> {
    Optional<CajaComprobante> findByCobro_Id(Integer cobroId);
    List<CajaComprobante> findByAtencion_Turno_IdOrderByFechaAsc(Integer turnoId);
}
