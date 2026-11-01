package com.laramadita.backend.pedidos.model;

public enum EstadoAtencion {
	ABIERTA,
	PENDIENTE_PAGO,
	CERRADA;

	public boolean abierta() {
		return this != CERRADA;
	}
}
