package com.laramadita.backend.caja.repository;
import com.laramadita.backend.caja.model.CajaMovimiento;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;
public interface CajaMovimientoRepository extends JpaRepository<CajaMovimiento, Integer> {
    List<CajaMovimiento> findBySesion_IdOrderByFechaAsc(Integer sesionId);
}
