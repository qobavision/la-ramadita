package com.laramadita.backend.pedidos.repository;

import com.laramadita.backend.pedidos.model.Atencion;
import com.laramadita.backend.pedidos.model.EstadoAtencion;
import com.laramadita.backend.turnos.model.Turno;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AtencionRepository extends JpaRepository<Atencion, Integer> {

	boolean existsByMesa_IdAndFechaFinIsNull(Integer mesaId);

	@EntityGraph(attributePaths = { "mesa", "mesa.zona", "mesero", "turno", "turno.unidad" })
	Optional<Atencion> findWithMesaById(Integer id);

	@EntityGraph(attributePaths = { "mesa", "mesa.zona", "mesero", "turno", "turno.unidad" })
	List<Atencion> findByTurnoAndEstadoInOrderByFechaInicioDesc(Turno turno, Collection<EstadoAtencion> estados);

	@EntityGraph(attributePaths = { "mesa", "mesa.zona", "mesero", "turno", "turno.unidad" })
	Optional<Atencion> findFirstByMesa_IdAndFechaFinIsNull(Integer mesaId);
}
