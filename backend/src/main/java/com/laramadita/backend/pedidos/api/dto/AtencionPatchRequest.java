package com.laramadita.backend.pedidos.api.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record AtencionPatchRequest(
		@Size(max = 120) String nombreCliente,
		@Min(1) Integer cantidadComensales) {
}
