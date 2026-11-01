package com.laramadita.backend.pedidos.api.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AtencionRequest(
		@NotBlank String tipo,
		Integer mesaId,
		@Size(max = 120) String nombreCliente,
		@Min(1) Integer cantidadComensales) {
}
