package com.laramadita.backend.pedidos.repository;

import com.laramadita.backend.pedidos.model.Atencion;
import com.laramadita.backend.pedidos.model.EstadoAtencion;
import com.laramadita.backend.turnos.model.EstadoTurno;
import com.laramadita.backend.turnos.model.Turno;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import jakarta.persistence.LockModeType;

public interface AtencionRepository extends JpaRepository<Atencion, Integer> {

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select a from Atencion a where a.id = :id")
	Optional<Atencion> findLockedById(Integer id);

	@EntityGraph(attributePaths = { "mesa", "mesa.zona", "mesero", "turno", "turno.unidad" })
	List<Atencion> findByTurnoAndMesero_IdAndEstadoInOrderByFechaInicioDesc(
			Turno turno, Integer meseroId, Collection<EstadoAtencion> estados);

	boolean existsByMesa_IdAndFechaFinIsNull(Integer mesaId);

	@EntityGraph(attributePaths = { "mesa", "mesa.zona", "mesero", "turno", "turno.unidad" })
	Optional<Atencion> findWithMesaById(Integer id);

	@EntityGraph(attributePaths = { "mesa", "mesa.zona", "mesero", "turno", "turno.unidad" })
	List<Atencion> findByTurnoAndEstadoInOrderByFechaInicioDesc(Turno turno, Collection<EstadoAtencion> estados);

	@EntityGraph(attributePaths = { "mesa", "mesa.zona", "mesero", "turno", "turno.unidad" })
	Optional<Atencion> findFirstByMesa_IdAndFechaFinIsNull(Integer mesaId);

	@EntityGraph(attributePaths = { "mesa", "turno" })
	List<Atencion> findByFechaFinIsNullAndTurno_Estado(EstadoTurno estado);
}
