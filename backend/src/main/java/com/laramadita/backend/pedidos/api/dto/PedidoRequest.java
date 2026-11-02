package com.laramadita.backend.pedidos.api.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record PedidoRequest(
		boolean enviar,
		@NotNull @Valid List<LineaPedidoRequest> lineas) {
}
