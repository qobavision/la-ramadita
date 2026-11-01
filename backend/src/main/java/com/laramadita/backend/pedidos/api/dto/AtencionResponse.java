package com.laramadita.backend.pedidos.api.dto;

import com.laramadita.backend.pedidos.model.Atencion;
import com.laramadita.backend.usuarios.model.Usuario;
import java.time.LocalDateTime;
import java.util.List;

public record AtencionResponse(
		Integer atencionId,
		String codigoVisual,
		String tipo,
		MesaAtencionResponse mesa,
		String nombreCliente,
		Integer cantidadComensales,
		LocalDateTime horaInicio,
		String estado,
		String meseroResponsable,
		List<PedidoResponse> pedidos) {

	public static AtencionResponse de(Atencion atencion, List<PedidoResponse> pedidos) {
		return new AtencionResponse(
				atencion.getId(),
				atencion.codigoVisual(),
				atencion.getTipo().name(),
				MesaAtencionResponse.de(atencion.getMesa()),
				atencion.getNombreCliente(),
				atencion.getCantidadComensales(),
				atencion.getFechaInicio(),
				atencion.getEstado().name(),
				nombreDe(atencion.getMesero()),
				pedidos);
	}

	public static AtencionResponse de(Atencion atencion) {
		return de(atencion, List.of());
	}

	private static String nombreDe(Usuario usuario) {
		if (usuario == null) {
			return "";
		}
		String apellido = usuario.getApellido() == null ? "" : usuario.getApellido().trim();
		return (usuario.getNombre() + " " + apellido).trim();
	}
}
