package com.laramadita.backend.pedidos.repository;

import com.laramadita.backend.pedidos.model.EstadoPedido;
import com.laramadita.backend.pedidos.model.Pedido;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PedidoRepository extends JpaRepository<Pedido, Integer> {

	@EntityGraph(attributePaths = { "atencion", "atencion.mesa", "atencion.mesa.zona", "atencion.mesero", "detalles", "detalles.producto", "detalles.padre" })
	List<Pedido> findByAtencion_Turno_IdAndAtencion_FechaFinIsNullAndEstadoInOrderByFechaEnvioAsc(
			Integer turnoId, List<EstadoPedido> estados);

	@Query("select p.atencion.id from Pedido p where p.id = :id")
	Optional<Integer> findAtencionIdById(Integer id);

	@EntityGraph(attributePaths = { "atencion", "atencion.mesa", "atencion.mesa.zona", "usuario", "detalles", "detalles.producto", "detalles.padre" })
	Optional<Pedido> findWithDetallesById(Integer id);

	@EntityGraph(attributePaths = { "detalles", "detalles.producto", "detalles.padre", "usuario" })
	List<Pedido> findByAtencion_IdOrderByFechaCreacionAsc(Integer atencionId);

	@EntityGraph(attributePaths = { "detalles", "detalles.producto", "detalles.padre" })
	Optional<Pedido> findFirstByAtencion_IdAndEstadoOrderByFechaCreacionDesc(Integer atencionId, EstadoPedido estado);

	@Query("""
			select distinct p.atencion.id from Pedido p
			join p.detalles d
			where p.atencion.id in :ids
			  and p.fechaEnvio is not null
			  and p.estado in ('ENVIADO_COCINA', 'EN_PREPARACION')
			  and d.estadoItem = 'ACTIVO'
			""")
	List<Integer> idsConCocinaPendiente(@Param("ids") Collection<Integer> ids);

	@Query("""
			select count(p) from Pedido p
			where p.estado = :estado
			  and p.fechaPreparado >= :desde and p.fechaPreparado < :hasta
			""")
	long contarPreparadosEntre(
			@Param("estado") EstadoPedido estado,
			@Param("desde") LocalDateTime desde,
			@Param("hasta") LocalDateTime hasta);
}
