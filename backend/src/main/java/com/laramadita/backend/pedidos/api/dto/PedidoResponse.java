package com.laramadita.backend.pedidos.api.dto;

import com.laramadita.backend.pedidos.model.Pedido;
import java.time.LocalDateTime;
import java.util.List;

public record PedidoResponse(
		Integer id,
		Integer atencionId,
		String estado,
		LocalDateTime fechaCreacion,
		LocalDateTime fechaEnvio,
		List<PedidoDetalleResponse> detalles) {

	public static PedidoResponse de(Pedido pedido) {
		return new PedidoResponse(
				pedido.getId(),
				pedido.getAtencion().getId(),
				pedido.getEstado().name(),
				pedido.getFechaCreacion(),
				pedido.getFechaEnvio(),
				pedido.getDetalles().stream().map(PedidoDetalleResponse::de).toList());
	}
}
