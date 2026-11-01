package com.laramadita.backend.pedidos.api.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

public record PedidoRequest(
		boolean enviar,
		@NotEmpty @Valid List<LineaPedidoRequest> lineas) {
}
