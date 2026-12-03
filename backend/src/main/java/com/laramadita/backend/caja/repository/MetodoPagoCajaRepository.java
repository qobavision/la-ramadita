package com.laramadita.backend.caja.repository;
import com.laramadita.backend.caja.model.MetodoPagoCaja;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;
public interface MetodoPagoCajaRepository extends JpaRepository<MetodoPagoCaja, Integer> {
    Optional<MetodoPagoCaja> findByNombreAndActivoTrue(String nombre);
}
