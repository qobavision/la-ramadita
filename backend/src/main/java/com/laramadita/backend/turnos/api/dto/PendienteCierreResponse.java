package com.laramadita.backend.turnos.api.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.laramadita.backend.pedidos.model.Atencion;
import com.laramadita.backend.pedidos.model.EstadoAtencion;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/** Qué impide finalizar el turno, para que el supervisor sepa a quién esperar. */
public record PendienteCierreResponse(
		int mesasOcupadas,
		int pedidosEnCocina,
		int mesasPorCobrar,
		int paraLlevarAbiertos,
		int paraLlevarPorCobrar,
		String mensaje) {

	public static PendienteCierreResponse de(List<Atencion> atenciones) {
		return de(atenciones, Set.of());
	}

	public static PendienteCierreResponse de(List<Atencion> atenciones, Set<Integer> enCocina) {
		List<String> ocupadas = new ArrayList<>();
		List<String> cocina = new ArrayList<>();
		List<String> cobrar = new ArrayList<>();
		List<String> llevarAbiertos = new ArrayList<>();
		List<String> llevarCobrar = new ArrayList<>();
		for (Atencion atencion : atenciones) {
			boolean mesa = atencion.getMesa() != null;
			String etiqueta = atencion.etiquetaOperativa();
			if (atencion.getEstado() == EstadoAtencion.PENDIENTE_PAGO) {
				if (mesa) {
					cobrar.add(etiqueta);
				} else {
					llevarCobrar.add(etiqueta);
				}
			} else if (atencion.getEstado() == EstadoAtencion.ABIERTA) {
				if (atencion.getId() != null && enCocina.contains(atencion.getId())) {
					cocina.add(etiqueta);
				} else if (mesa) {
					ocupadas.add(etiqueta);
				} else {
					llevarAbiertos.add(etiqueta);
				}
			}
		}
		int nOcupadas = ocupadas.size();
		int nCocina = cocina.size();
		int nCobrar = cobrar.size();
		int nLlevar = llevarAbiertos.size();
		int nLlevarCobrar = llevarCobrar.size();
		return new PendienteCierreResponse(
				nOcupadas,
				nCocina,
				nCobrar,
				nLlevar,
				nLlevarCobrar,
				mensajeDe(ocupadas, cocina, cobrar, llevarAbiertos, llevarCobrar));
	}

	@JsonIgnore
	public boolean bloquea() {
		return mesasOcupadas + pedidosEnCocina + mesasPorCobrar + paraLlevarAbiertos + paraLlevarPorCobrar > 0;
	}

	private static String mensajeDe(
			List<String> ocupadas,
			List<String> cocina,
			List<String> cobrar,
			List<String> llevarAbiertos,
			List<String> llevarCobrar) {
		List<String> partes = new ArrayList<>();
		agregar(partes, ocupadas, "ocupada", "ocupadas");
		agregar(partes, llevarAbiertos, "para llevar sin cerrar", "para llevar sin cerrar");
		agregar(partes, cocina, "en cocina", "en cocina");
		agregar(partes, cobrar, "por cobrar", "por cobrar");
		agregar(partes, llevarCobrar, "para llevar por cobrar", "para llevar por cobrar");
		if (partes.isEmpty()) {
			return "";
		}
		return "No se puede finalizar: " + unir(partes) + ".";
	}

	private static void agregar(List<String> partes, List<String> etiquetas, String uno, String varios) {
		if (etiquetas.isEmpty()) {
			return;
		}
		partes.add(unir(etiquetas) + " " + (etiquetas.size() == 1 ? uno : varios));
	}

	private static String unir(List<String> partes) {
		if (partes.size() == 1) {
			return partes.get(0);
		}
		return String.join(", ", partes.subList(0, partes.size() - 1)) + " y " + partes.get(partes.size() - 1);
	}
}
