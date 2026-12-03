package com.laramadita.backend.pedidos.api.dto;

import jakarta.validation.constraints.Size;

public record CancelarLineaRequest(@Size(max = 500) String motivo) {
}
