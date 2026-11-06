package com.laramadita.backend.pedidos.api.dto;

import com.laramadita.backend.pedidos.model.PedidoDetalle;
import java.math.BigDecimal;

public record PedidoDetalleResponse(
		Integer id,
		Integer productoId,
		String nombre,
		int cantidad,
		BigDecimal precioUnitario,
		String observacion,
		Integer comensalNumero,
		String estadoItem,
		String estadoCocina,
		Integer padreId,
		boolean bebida) {

	public static PedidoDetalleResponse de(PedidoDetalle detalle) {
		return new PedidoDetalleResponse(
				detalle.getId(),
				detalle.getProducto().getId(),
				detalle.getProducto().getNombre(),
				detalle.getCantidad(),
				detalle.getPrecioUnitario(),
				detalle.getObservacion(),
				detalle.getComensalNumero(),
				detalle.getEstadoItem().name(),
				detalle.getEstadoCocina().name(),
				detalle.getPadre() == null ? null : detalle.getPadre().getId(),
				detalle.esBebida());
	}
}
