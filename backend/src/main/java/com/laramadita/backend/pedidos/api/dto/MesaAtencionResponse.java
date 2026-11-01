package com.laramadita.backend.pedidos.api.dto;

import com.laramadita.backend.zonas.model.Mesa;

public record MesaAtencionResponse(Integer id, String numero, String zona) {

	public static MesaAtencionResponse de(Mesa mesa) {
		if (mesa == null) {
			return null;
		}
		return new MesaAtencionResponse(mesa.getId(), mesa.getNumero(), mesa.getZona().getNombre());
	}
}
