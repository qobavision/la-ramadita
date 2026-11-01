package com.laramadita.backend.pedidos.model;

public enum EstadoPedido {
	BORRADOR,
	ENVIADO_COCINA,
	CERRADO,
	CANCELADO;

	public boolean sePuedeEditar() {
		return this == BORRADOR;
	}
}
