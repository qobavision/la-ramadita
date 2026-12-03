package com.laramadita.backend.supervision.api;

import java.math.BigDecimal;
import java.util.List;

/** Foto de solo lectura del día operativo para el inicio del supervisor. Importes en soles. */
public record OperacionResponse(
		int pedidosEnCurso,
		int pedidosAtendidos,
		BigDecimal ventas,
		List<Caja> cajas,
		List<Cocina> cocina,
		List<Mesa> mesas) {

	public record Caja(
			Integer id,
			String nombre,
			String zona,
			String responsable,
			String horaApertura,
			String estado,
			BigDecimal monto) {
	}

	public record Cocina(
			String id,
			String origen,
			String mesero,
			List<String> productos,
			String estado,
			String tiempo) {
	}

	public record Mesa(
			Integer id,
			String nombre,
			String zona,
			String estado,
			String mesero,
			String pedido,
			String tiempo,
			BigDecimal total) {
	}
}
