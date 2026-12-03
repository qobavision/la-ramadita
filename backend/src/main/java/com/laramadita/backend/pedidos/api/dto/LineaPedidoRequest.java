package com.laramadita.backend.pedidos.api.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record LineaPedidoRequest(
		@NotNull Integer productoId,
		@NotNull @Min(1) Integer cantidad,
		@Size(max = 500) String observacion,
		@Min(1) Integer comensalNumero,
		Integer entradaProductoId) {
}
