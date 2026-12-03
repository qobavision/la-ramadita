package com.laramadita.backend.caja.repository;
import com.laramadita.backend.caja.model.CajaCobro;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
public interface CajaCobroRepository extends JpaRepository<CajaCobro, Integer> {
    Optional<CajaCobro> findByClave(String clave);
    List<CajaCobro> findByAtencion_Turno_IdOrderByFechaAsc(Integer turnoId);

    @Query("select coalesce(sum(c.monto), 0) from CajaCobro c where c.fecha >= :desde and c.fecha < :hasta")
    BigDecimal sumarMontoEntre(@Param("desde") LocalDateTime desde, @Param("hasta") LocalDateTime hasta);

    @Query("select c.sesion.id, coalesce(sum(c.monto), 0) from CajaCobro c where c.sesion.turno.id = :turnoId group by c.sesion.id")
    List<Object[]> sumarPorSesionDelTurno(@Param("turnoId") Integer turnoId);
}
