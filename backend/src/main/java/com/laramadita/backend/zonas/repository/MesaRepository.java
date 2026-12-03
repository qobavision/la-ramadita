package com.laramadita.backend.zonas.repository;

import com.laramadita.backend.zonas.model.EstadoMesa;
import com.laramadita.backend.zonas.model.Mesa;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MesaRepository extends JpaRepository<Mesa, Integer> {

	@EntityGraph(attributePaths = "zona")
	List<Mesa> findAllByOrderByZona_NombreAscIdAsc();

	@EntityGraph(attributePaths = "zona")
	Optional<Mesa> findWithZonaById(Integer id);

	List<Mesa> findByEstadoNot(EstadoMesa estado);
}
