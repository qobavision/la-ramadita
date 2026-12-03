package com.laramadita.backend.caja.repository;

import com.laramadita.backend.caja.model.CajaSesion;
import java.util.*;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CajaSesionRepository extends JpaRepository<CajaSesion, Integer> {
    Optional<CajaSesion> findFirstByUsuario_IdAndEstadoOrderByAperturaDesc(Integer usuarioId, String estado);
    List<CajaSesion> findByUsuario_IdOrderByAperturaDesc(Integer usuarioId);
    boolean existsByTurno_IdAndEstado(Integer turnoId, String estado);

    @EntityGraph(attributePaths = { "usuario", "turno", "turno.unidad" })
    List<CajaSesion> findByTurno_IdOrderByAperturaAsc(Integer turnoId);
}
