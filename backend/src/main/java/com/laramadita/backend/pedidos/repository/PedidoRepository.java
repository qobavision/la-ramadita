package com.laramadita.backend.pedidos.repository;

import com.laramadita.backend.pedidos.model.EstadoPedido;
import com.laramadita.backend.pedidos.model.Pedido;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PedidoRepository extends JpaRepository<Pedido, Integer> {

	@EntityGraph(attributePaths = { "atencion", "atencion.mesa", "atencion.mesa.zona", "usuario", "detalles", "detalles.producto", "detalles.padre" })
	Optional<Pedido> findWithDetallesById(Integer id);

	@EntityGraph(attributePaths = { "detalles", "detalles.producto", "detalles.padre", "usuario" })
	List<Pedido> findByAtencion_IdOrderByFechaCreacionAsc(Integer atencionId);

	@EntityGraph(attributePaths = { "detalles", "detalles.producto", "detalles.padre" })
	Optional<Pedido> findFirstByAtencion_IdAndEstadoOrderByFechaCreacionDesc(Integer atencionId, EstadoPedido estado);
}
