package com.laramadita.backend.supervision.service;

import com.laramadita.backend.caja.model.CajaSesion;
import com.laramadita.backend.caja.repository.CajaCobroRepository;
import com.laramadita.backend.caja.repository.CajaSesionRepository;
import com.laramadita.backend.pedidos.model.Atencion;
import com.laramadita.backend.pedidos.model.EstadoAtencion;
import com.laramadita.backend.pedidos.model.EstadoItemPedido;
import com.laramadita.backend.pedidos.model.EstadoPedido;
import com.laramadita.backend.pedidos.model.Pedido;
import com.laramadita.backend.pedidos.model.PedidoDetalle;
import com.laramadita.backend.pedidos.repository.AtencionRepository;
import com.laramadita.backend.pedidos.repository.PedidoRepository;
import com.laramadita.backend.supervision.api.OperacionResponse;
import com.laramadita.backend.turnos.model.EstadoTurno;
import com.laramadita.backend.turnos.model.Turno;
import com.laramadita.backend.turnos.repository.TurnoRepository;
import com.laramadita.backend.usuarios.model.Usuario;
import com.laramadita.backend.zonas.model.EstadoMesa;
import com.laramadita.backend.zonas.model.Mesa;
import com.laramadita.backend.zonas.repository.MesaRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OperacionService {

	private static final ZoneId LIMA = ZoneId.of("America/Lima");
	private static final DateTimeFormatter HORA = DateTimeFormatter.ofPattern("HH:mm");
	private static final List<EstadoTurno> EN_CURSO = List.of(EstadoTurno.ABIERTO, EstadoTurno.EN_CIERRE);
	private static final List<EstadoAtencion> ABIERTAS = List.of(EstadoAtencion.ABIERTA, EstadoAtencion.PENDIENTE_PAGO);
	private static final List<EstadoPedido> DEL_TURNO = List.of(
			EstadoPedido.BORRADOR, EstadoPedido.ENVIADO_COCINA, EstadoPedido.EN_PREPARACION, EstadoPedido.PREPARADO);

	private final TurnoRepository turnos;
	private final AtencionRepository atenciones;
	private final PedidoRepository pedidos;
	private final MesaRepository mesas;
	private final CajaSesionRepository sesiones;
	private final CajaCobroRepository cobros;
	private final Clock reloj;

	public OperacionService(
			TurnoRepository turnos,
			AtencionRepository atenciones,
			PedidoRepository pedidos,
			MesaRepository mesas,
			CajaSesionRepository sesiones,
			CajaCobroRepository cobros,
			Clock reloj) {
		this.turnos = turnos;
		this.atenciones = atenciones;
		this.pedidos = pedidos;
		this.mesas = mesas;
		this.sesiones = sesiones;
		this.cobros = cobros;
		this.reloj = reloj;
	}

	@Transactional(readOnly = true)
	public OperacionResponse actual() {
		LocalDateTime ahora = LocalDateTime.ofInstant(reloj.instant(), ZoneOffset.UTC);
		var dia = reloj.instant().atZone(LIMA).toLocalDate();
		LocalDateTime desde = dia.atStartOfDay(LIMA).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
		LocalDateTime hasta = dia.plusDays(1).atStartOfDay(LIMA).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
		BigDecimal ventas = cobros.sumarMontoEntre(desde, hasta);
		int atendidos = Math.toIntExact(pedidos.contarPreparadosEntre(EstadoPedido.PREPARADO, desde, hasta));
		Turno turno = turnos.findFirstByEstadoInOrderByFechaAperturaDesc(EN_CURSO).orElse(null);
		List<Atencion> abiertas = turno == null ? List.of()
				: atenciones.findByTurnoAndEstadoInOrderByFechaInicioDesc(turno, ABIERTAS);
		List<Pedido> envios = turno == null ? List.of()
				: pedidos.findByAtencion_Turno_IdAndAtencion_FechaFinIsNullAndEstadoInOrderByFechaEnvioAsc(
						turno.getId(), DEL_TURNO);
		return new OperacionResponse(
				contarEnCurso(envios),
				atendidos,
				ventas == null ? BigDecimal.ZERO : ventas,
				cajas(turno),
				cocina(envios, ahora),
				mesas(abiertas, envios));
	}

	private List<OperacionResponse.Caja> cajas(Turno turno) {
		if (turno == null) {
			return List.of();
		}
		Map<Integer, BigDecimal> montos = new LinkedHashMap<>();
		for (Object[] fila : cobros.sumarPorSesionDelTurno(turno.getId())) {
			montos.put((Integer) fila[0], (BigDecimal) fila[1]);
		}
		String zona = turno.getUnidad().getNombre().etiqueta();
		List<OperacionResponse.Caja> lista = new ArrayList<>();
		for (CajaSesion sesion : sesiones.findByTurno_IdOrderByAperturaAsc(turno.getId())) {
			lista.add(new OperacionResponse.Caja(
					sesion.getId(),
					"Caja " + sesion.getId(),
					zona,
					persona(sesion.getUsuario()),
					sesion.getApertura().atZone(ZoneOffset.UTC).withZoneSameInstant(LIMA).format(HORA),
					sesion.abierta() ? "Abierta" : "Cerrada",
					montos.getOrDefault(sesion.getId(), BigDecimal.ZERO)));
		}
		return lista;
	}

	private List<OperacionResponse.Cocina> cocina(List<Pedido> envios, LocalDateTime ahora) {
		Map<Integer, List<Pedido>> grupos = new LinkedHashMap<>();
		for (Pedido pedido : envios) {
			if (pedido.getFechaEnvio() == null) {
				continue;
			}
			grupos.computeIfAbsent(pedido.getAtencion().getId(), id -> new ArrayList<>()).add(pedido);
		}
		List<OperacionResponse.Cocina> tickets = new ArrayList<>();
		for (List<Pedido> grupo : grupos.values()) {
			List<String> productos = productosActivos(grupo);
			if (productos.isEmpty()) {
				continue;
			}
			Atencion atencion = grupo.getFirst().getAtencion();
			LocalDateTime inicio = grupo.stream().map(Pedido::getFechaEnvio).filter(Objects::nonNull)
					.min(Comparator.naturalOrder()).orElse(ahora);
			tickets.add(new OperacionResponse.Cocina(
					atencion.codigoVisual(),
					origen(atencion),
					persona(atencion.getMesero()),
					productos,
					estadoCocina(grupo),
					tiempo(inicio, ahora)));
		}
		return tickets;
	}

	private List<OperacionResponse.Mesa> mesas(List<Atencion> abiertas, List<Pedido> envios) {
		Map<Integer, Atencion> porMesa = new LinkedHashMap<>();
		for (Atencion atencion : abiertas) {
			if (atencion.getMesa() != null) {
				porMesa.putIfAbsent(atencion.getMesa().getId(), atencion);
			}
		}
		Map<Integer, List<Pedido>> porAtencion = new LinkedHashMap<>();
		for (Pedido pedido : envios) {
			porAtencion.computeIfAbsent(pedido.getAtencion().getId(), id -> new ArrayList<>()).add(pedido);
		}
		LocalDateTime ahora = LocalDateTime.ofInstant(reloj.instant(), ZoneOffset.UTC);
		List<OperacionResponse.Mesa> lista = new ArrayList<>();
		for (Mesa mesa : mesas.findAllByOrderByZona_NombreAscIdAsc()) {
			if (!mesa.isActivo()) {
				continue;
			}
			Atencion atencion = porMesa.get(mesa.getId());
			List<Pedido> delMesa = atencion == null ? List.of() : porAtencion.getOrDefault(atencion.getId(), List.of());
			LocalDateTime enviado = delMesa.stream().map(Pedido::getFechaEnvio).filter(Objects::nonNull)
					.min(Comparator.naturalOrder()).orElse(null);
			lista.add(new OperacionResponse.Mesa(
					mesa.getId(),
					"Mesa " + mesa.getNumero(),
					mesa.getZona().getNombre(),
					estadoMesa(mesa.getEstado()),
					atencion == null ? null : persona(atencion.getMesero()),
					atencion == null ? null : atencion.codigoVisual(),
					enviado == null ? null : tiempo(enviado, ahora),
					atencion == null ? null : total(delMesa)));
		}
		return lista;
	}

	private static int contarEnCurso(List<Pedido> envios) {
		int total = 0;
		for (Pedido pedido : envios) {
			if (pedido.getFechaEnvio() == null) {
				continue;
			}
			if (pedido.getEstado() != EstadoPedido.ENVIADO_COCINA && pedido.getEstado() != EstadoPedido.EN_PREPARACION) {
				continue;
			}
			if (pedido.getDetalles().stream().anyMatch(d -> d.getEstadoItem() == EstadoItemPedido.ACTIVO)) {
				total += 1;
			}
		}
		return total;
	}

	private static String estadoCocina(List<Pedido> grupo) {
		boolean enProceso = grupo.stream().anyMatch(p -> p.getEstado() == EstadoPedido.EN_PREPARACION);
		boolean nuevo = grupo.stream().anyMatch(p -> p.getEstado() == EstadoPedido.ENVIADO_COCINA
				&& p.getDetalles().stream().anyMatch(d -> d.getEstadoItem() == EstadoItemPedido.ACTIVO));
		if (enProceso) {
			return "En preparación";
		}
		return nuevo ? "Nuevo" : "Preparado";
	}

	private static List<String> productosActivos(List<Pedido> grupo) {
		List<String> nombres = new ArrayList<>();
		for (Pedido pedido : grupo) {
			for (PedidoDetalle detalle : pedido.getDetalles()) {
				if (detalle.getPadre() != null || detalle.getEstadoItem() != EstadoItemPedido.ACTIVO) {
					continue;
				}
				nombres.add(detalle.getCantidad() > 1
						? detalle.getCantidad() + " " + detalle.getProducto().getNombre()
						: detalle.getProducto().getNombre());
			}
		}
		return nombres;
	}

	private static BigDecimal total(List<Pedido> delMesa) {
		BigDecimal suma = BigDecimal.ZERO;
		for (Pedido pedido : delMesa) {
			if (pedido.getEstado() == EstadoPedido.CANCELADO) {
				continue;
			}
			for (PedidoDetalle detalle : pedido.getDetalles()) {
				if (detalle.getEstadoItem() != EstadoItemPedido.ACTIVO) {
					continue;
				}
				suma = suma.add(detalle.getPrecioUnitario().multiply(BigDecimal.valueOf(detalle.getCantidad())));
			}
		}
		return suma;
	}

	private static String origen(Atencion atencion) {
		if (atencion.getMesa() != null) {
			String numero = atencion.getMesa().getNumero();
			return "Mesa " + (numero.length() < 2 ? "0" + numero : numero);
		}
		String cliente = atencion.getNombreCliente();
		return cliente == null || cliente.isBlank() ? "Para llevar" : "Para llevar " + cliente;
	}

	private static String estadoMesa(EstadoMesa estado) {
		return switch (estado) {
			case DISPONIBLE -> "Libre";
			case PENDIENTE_PAGO -> "Por cobrar";
			case OCUPADA -> "Ocupada";
		};
	}

	private static String persona(Usuario usuario) {
		if (usuario == null || usuario.getNombre() == null || usuario.getNombre().isBlank()) {
			return "—";
		}
		String apellido = usuario.getApellido() == null ? "" : usuario.getApellido().trim();
		return apellido.isBlank() ? usuario.getNombre().trim() : (usuario.getNombre().trim() + " " + apellido);
	}

	static String tiempo(LocalDateTime inicio, LocalDateTime ahora) {
		long minutos = Math.max(0, Duration.between(inicio, ahora).toMinutes());
		if (minutos < 60) {
			return minutos + " min";
		}
		return (minutos / 60) + " h " + (minutos % 60) + " min";
	}
}
