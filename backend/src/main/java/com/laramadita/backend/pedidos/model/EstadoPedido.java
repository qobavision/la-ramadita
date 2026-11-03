package com.laramadita.backend.pedidos.model;

public enum EstadoPedido {
	BORRADOR,
	ENVIADO_COCINA,
	EN_PREPARACION,
	PREPARADO,
	CERRADO,
	CANCELADO;

	public boolean sePuedeEditar() {
		return this == BORRADOR;
	}
}
