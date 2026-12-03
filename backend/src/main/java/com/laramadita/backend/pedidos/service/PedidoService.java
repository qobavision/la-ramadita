package com.laramadita.backend.pedidos.service;

import com.laramadita.backend.caja.repository.CajaPagoDetalleRepository;
import com.laramadita.backend.pedidos.api.dto.AtencionPatchRequest;
import com.laramadita.backend.pedidos.api.dto.AtencionRequest;
import com.laramadita.backend.pedidos.api.dto.AtencionResponse;
import com.laramadita.backend.pedidos.api.dto.LineaPedidoRequest;
import com.laramadita.backend.pedidos.api.dto.PedidoRequest;
import com.laramadita.backend.pedidos.api.dto.PedidoResponse;
import com.laramadita.backend.pedidos.model.Atencion;
import com.laramadita.backend.pedidos.model.EstadoAtencion;
import com.laramadita.backend.pedidos.model.EstadoPedido;
import com.laramadita.backend.pedidos.model.Pedido;
import com.laramadita.backend.pedidos.model.PedidoDetalle;
import com.laramadita.backend.pedidos.model.PedidoHistorial;
import com.laramadita.backend.pedidos.repository.PedidoHistorialRepository;
import com.laramadita.backend.pedidos.model.TipoAtencion;
import com.laramadita.backend.pedidos.repository.AtencionRepository;
import com.laramadita.backend.pedidos.repository.PedidoRepository;
import com.laramadita.backend.productos.model.AmbitoCarta;
import com.laramadita.backend.productos.model.Carta;
import com.laramadita.backend.productos.model.CartaDetalle;
import com.laramadita.backend.productos.model.CategoriaProducto;
import com.laramadita.backend.productos.model.EstadoProductoCarta;
import com.laramadita.backend.productos.model.SeccionCarta;
import com.laramadita.backend.productos.repository.CartaRepository;
import com.laramadita.backend.shared.error.ConflictoException;
import com.laramadita.backend.shared.error.RecursoNoEncontradoException;
import com.laramadita.backend.shared.error.ReglaNegocioException;
import com.laramadita.backend.shared.error.OperacionNoAutorizadaException;
import com.laramadita.backend.usuarios.model.RolNombre;
import com.laramadita.backend.turnos.model.EstadoTurno;
import com.laramadita.backend.turnos.model.Turno;
import com.laramadita.backend.turnos.repository.TurnoRepository;
import com.laramadita.backend.usuarios.model.Usuario;
import com.laramadita.backend.usuarios.repository.UsuarioRepository;
import com.laramadita.backend.zonas.model.Mesa;
import com.laramadita.backend.zonas.repository.MesaRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.context.ApplicationEventPublisher;
import com.laramadita.backend.pedidos.tiemporeal.PedidosActualizados;
import com.laramadita.backend.pedidos.model.EstadoItemPedido;
import com.laramadita.backend.pedidos.model.EstadoCocinaItem;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class PedidoService {

	private static final List<EstadoTurno> TURNO_EN_CURSO = List.of(EstadoTurno.ABIERTO, EstadoTurno.EN_CIERRE);
	private static final List<EstadoAtencion> ATENCIONES_ABIERTAS = List.of(
			EstadoAtencion.ABIERTA, EstadoAtencion.PENDIENTE_PAGO);

	private final AtencionRepository atenciones;
	private final PedidoRepository pedidos;
	private final MesaRepository mesas;
	private final TurnoRepository turnos;
	private final UsuarioRepository usuarios;
	private final CartaRepository cartas;
	private final PedidoHistorialRepository historial;
	private final ApplicationEventPublisher eventos;
	private final CajaPagoDetalleRepository pagosDetalle;

	public PedidoService(
			AtencionRepository atenciones,
			PedidoRepository pedidos,
			MesaRepository mesas,
			TurnoRepository turnos,
			UsuarioRepository usuarios,
			CartaRepository cartas,
			PedidoHistorialRepository historial, ApplicationEventPublisher eventos,
			CajaPagoDetalleRepository pagosDetalle) {
		this.atenciones = atenciones;
		this.pedidos = pedidos;
		this.mesas = mesas;
		this.turnos = turnos;
		this.usuarios = usuarios;
		this.cartas = cartas;
		this.historial = historial;
		this.eventos = eventos;
		this.pagosDetalle = pagosDetalle;
	}

	public AtencionResponse crearAtencion(AtencionRequest request, String username) {
		Usuario mesero = exigirUsuario(username);
		Turno turno = exigirTurnoAbierto();
		int comensales = request.cantidadComensales() == null ? 1 : request.cantidadComensales();
		TipoAtencion tipo = exigirTipo(request.tipo());
		Atencion atencion;
		if (tipo == TipoAtencion.PARA_LLEVAR) {
			atencion = Atencion.paraLlevar(turno, mesero, request.nombreCliente(), comensales);
		} else {
			Mesa mesa = exigirMesaLibre(request.mesaId());
			if (atenciones.existsByMesa_IdAndFechaFinIsNull(mesa.getId())) {
				throw new ConflictoException("La mesa ya tiene una atención abierta");
			}
			atencion = Atencion.deMesa(turno, mesero, mesa, comensales);
			mesa.ocupar();
		}
		try {
			eventos.publishEvent(new PedidosActualizados());
			return responder(atenciones.save(atencion));
		} catch (DataIntegrityViolationException e) {
			throw new ConflictoException("La mesa ya tiene una atención abierta");
		}
	}

	@Transactional(readOnly = true)
	public List<AtencionResponse> listarAbiertas(String username) {
		Turno turno = exigirTurnoAbierto();
		Usuario usuario = exigirUsuario(username);
		List<Atencion> visibles = puedeConsultarTodas(usuario)
				? atenciones.findByTurnoAndEstadoInOrderByFechaInicioDesc(turno, ATENCIONES_ABIERTAS)
				: atenciones.findByTurnoAndMesero_IdAndEstadoInOrderByFechaInicioDesc(
						turno, usuario.getId(), ATENCIONES_ABIERTAS);
		return visibles.stream()
				.map(this::responder)
				.toList();
	}

	@Transactional(readOnly = true)
	public AtencionResponse obtener(Integer id, String username) {
		Atencion atencion = exigirAtencion(id);
		exigirAcceso(atencion, exigirUsuario(username));
		return responder(atencion);
	}

	public AtencionResponse actualizarAtencion(Integer id, AtencionPatchRequest request, String username) {
		Atencion atencion = bloquearAtencion(id, exigirUsuario(username));
		if (request.nombreCliente() != null) {
			atencion.nombrar(request.nombreCliente());
		}
		if (request.cantidadComensales() != null) {
			atencion.cambiarComensales(request.cantidadComensales());
		}
		eventos.publishEvent(new PedidosActualizados());
		return responder(atencion);
	}

	/** Salida sin consumo: borradores vacíos y envíos anulados; bebidas admiten anulación tras preparar. */
	public AtencionResponse salirDeMesa(Integer id, String username) {
		Atencion atencion = atenciones.findLockedById(id)
				.orElseThrow(() -> new RecursoNoEncontradoException("No se encontró la atención"));
		exigirAcceso(atencion, exigirUsuario(username));
		// Una salida repetida no debe liberar una mesa que ya tenga otra atención.
		if (!atencion.estaAbierta() || atencion.getEstado() != EstadoAtencion.ABIERTA) {
			return responder(atencion);
		}
		List<Pedido> existentes = pedidos.findByAtencion_IdOrderByFechaCreacionAsc(id);
		boolean sinConsumo = existentes.stream().allMatch(p ->
				(p.getEstado() == EstadoPedido.BORRADOR && p.getFechaEnvio() == null && p.getDetalles().isEmpty()
				|| (p.getEstado() == EstadoPedido.ENVIADO_COCINA || p.getEstado() == EstadoPedido.CANCELADO)
				&& p.getDetalles().stream().allMatch(d -> d.getEstadoItem() == EstadoItemPedido.CANCELADO
						&& (d.esBebida() || d.getEstadoCocina() == EstadoCocinaItem.PENDIENTE))));
		if (sinConsumo) {
			atencion.cerrarSinConsumo();
			eventos.publishEvent(new PedidosActualizados());
		}
		return responder(atencion);
	}

	public PedidoResponse crearPedido(Integer atencionId, PedidoRequest request, String username) {
		Usuario usuario = exigirUsuario(username);
		Atencion atencion = bloquearAtencion(atencionId, usuario);
		Pedido pedido = pedidos.findFirstByAtencion_IdAndEstadoOrderByFechaCreacionDesc(
				atencionId, EstadoPedido.BORRADOR).orElseGet(() -> new Pedido(atencion, usuario));
		reemplazarBorrador(pedido, request);
		if (request.enviar()) {
			pedido.enviarACocina();
		}
		pedidos.saveAndFlush(pedido);
		if (request.enviar()) incorporarAdicionalEnProceso(pedido, usuario);
		if (request.enviar()) sincronizarCobro(pedido.getAtencion());
		eventos.publishEvent(new PedidosActualizados());
		return PedidoResponse.de(pedido);
	}

	public PedidoResponse actualizarBorrador(Integer pedidoId, PedidoRequest request, String username) {
		Pedido pedido = pedidoParaEscritura(pedidoId, username);
		reemplazarBorrador(pedido, request);
		if (request.enviar()) {
			pedido.enviarACocina();
		}
		pedidos.saveAndFlush(pedido);
		if (request.enviar()) incorporarAdicionalEnProceso(pedido, exigirUsuario(username));
		if (request.enviar()) sincronizarCobro(pedido.getAtencion());
		eventos.publishEvent(new PedidosActualizados());
		return PedidoResponse.de(pedido);
	}

	public PedidoResponse enviar(Integer pedidoId, String username) {
		Pedido pedido = pedidoParaEscritura(pedidoId, username);
		// Revalida disponibilidad sin reemplazar el precio histórico guardado.
		if (!pedido.getDetalles().isEmpty()) {
			Carta carta = cartaVigente(pedido.getAtencion());
			pedido.getDetalles().forEach(d -> exigirEnCarta(carta, d.getProducto().getId()));
		}
		pedido.enviarACocina();
		incorporarAdicionalEnProceso(pedido, exigirUsuario(username));
		sincronizarCobro(pedido.getAtencion());
		eventos.publishEvent(new PedidosActualizados());
		return PedidoResponse.de(pedido);
	}

	public PedidoResponse cancelarLinea(Integer pedidoId, Integer detalleId, String motivo, String username) {
		Pedido pedido = pedidoParaEscritura(pedidoId, username);
		PedidoDetalle detalle = pedido.getDetalles().stream().filter(d -> Objects.equals(d.getId(), detalleId))
				.findFirst().orElseThrow(() -> new RecursoNoEncontradoException("No se encontró la línea en el pedido"));
		boolean bebidaEnCocina = detalle.esBebida() && pedido.getEstado() == EstadoPedido.EN_PREPARACION;
		if (pedido.getEstado() != EstadoPedido.ENVIADO_COCINA && !bebidaEnCocina) {
			throw new ConflictoException(pedido.getEstado() == EstadoPedido.EN_PREPARACION || pedido.getEstado() == EstadoPedido.PREPARADO
					? "El pedido ya está en preparación o listo y no se puede anular"
					: "Solo se pueden cancelar líneas de pedidos pendientes de preparación");
		}
		List<PedidoDetalle> afectadas = pedido.getDetalles().stream()
				.filter(d -> d == detalle || d.getPadre() == detalle).toList();
		// Una entrada preparada también impide anular el menú completo.
		afectadas.forEach(PedidoDetalle::exigirCancelable);
		if (afectadas.stream().anyMatch(d -> pagosDetalle.existsByProducto_IdAndPago_Estado(d.getId(), "CONFIRMADO"))) {
			throw new ConflictoException("El producto ya tiene un cobro registrado y no se puede anular desde Mesero");
		}
		Usuario usuario = exigirUsuario(username);
		for (PedidoDetalle linea : afectadas) {
			historial.save(PedidoHistorial.cancelacion(linea, usuario, motivo));
			linea.cancelar();
		}
		pedido.cancelarSiEstaVacio();
		Atencion atencion = pedido.getAtencion();
		sincronizarCobro(atencion);
		eventos.publishEvent(new PedidosActualizados());
		return PedidoResponse.de(pedido);
	}

	private void sincronizarCobro(Atencion atencion) {
		atencion.sincronizarCobro(pedidos.findByAtencion_IdOrderByFechaCreacionAsc(atencion.getId()));
	}

	private void incorporarAdicionalEnProceso(Pedido pedido, Usuario autorEnvio) {
		Integer cocinero = pedidos.findByAtencion_IdOrderByFechaCreacionAsc(pedido.getAtencion().getId()).stream()
				.filter(p -> p.getEstado() == EstadoPedido.EN_PREPARACION)
				.map(Pedido::getIniciadoPorUsuarioId).filter(Objects::nonNull).findFirst().orElse(null);
		if (cocinero == null) return;
		pedido.iniciarPreparacion(cocinero);
		for (PedidoDetalle detalle : pedido.getDetalles()) {
			historial.save(PedidoHistorial.cocina(detalle, autorEnvio, EstadoCocinaItem.EN_PREPARACION));
			detalle.iniciarPreparacion();
		}
	}

	private void reemplazarBorrador(Pedido pedido, PedidoRequest request) {
		List<PedidoDetalle> nuevas = request.lineas().isEmpty() ? List.of()
				: armarLineas(pedido.getAtencion(), request.lineas());
		// Elimina solo detalles de BORRADOR. Los enviados nunca pasan por aquí.
		pedido.quitarEntradasBorrador();
		if (pedido.getId() != null) {
			pedidos.flush();
		}
		pedido.reemplazarDetalles(List.of());
		if (pedido.getId() != null) {
			pedidos.flush();
		}
		pedido.reemplazarDetalles(nuevas);
	}

	private Pedido pedidoParaEscritura(Integer pedidoId, String username) {
		Integer atencionId = pedidos.findAtencionIdById(pedidoId)
				.orElseThrow(() -> new RecursoNoEncontradoException("No se encontró el pedido"));
		bloquearAtencion(atencionId, exigirUsuario(username));
		return exigirPedido(pedidoId);
	}

	private Atencion bloquearAtencion(Integer id, Usuario usuario) {
		Atencion atencion = atenciones.findLockedById(id)
				.orElseThrow(() -> new RecursoNoEncontradoException("No se encontró la atención"));
		exigirAcceso(atencion, usuario);
		if (!atencion.estaAbierta()) {
			throw new ConflictoException("La atención ya no está abierta");
		}
		return atencion;
	}

	private void exigirAcceso(Atencion atencion, Usuario usuario) {
		if (puedeConsultarTodas(usuario)) {
			return;
		}
		if (!Objects.equals(atencion.getMesero().getId(), usuario.getId())
				|| !Objects.equals(atencion.getTurno().getId(), exigirTurnoAbierto().getId())) {
			throw new OperacionNoAutorizadaException("Solo puede acceder a sus atenciones del turno actual");
		}
	}

	private boolean puedeConsultarTodas(Usuario usuario) {
		return usuario.getRol().getNombre() == RolNombre.ADMINISTRADOR
				|| usuario.getRol().getNombre() == RolNombre.SUPERVISOR;
	}

	private AtencionResponse responder(Atencion atencion) {
		List<PedidoResponse> lista = pedidos.findByAtencion_IdOrderByFechaCreacionAsc(atencion.getId()).stream()
				.map(PedidoResponse::de)
				.toList();
		return AtencionResponse.de(atencion, lista);
	}

	private List<PedidoDetalle> armarLineas(Atencion atencion, List<LineaPedidoRequest> lineas) {
		Carta carta = cartaVigente(atencion);
		List<PedidoDetalle> resultado = new ArrayList<>();
		for (LineaPedidoRequest linea : lineas) {
			CartaDetalle oferta = exigirEnCarta(carta, linea.productoId());
			BigDecimal precio = precioHistorico(carta, oferta);
			PedidoDetalle padre = new PedidoDetalle(
					oferta.getProducto(),
					linea.cantidad(),
					precio,
					linea.observacion(),
					linea.comensalNumero());
			resultado.add(padre);
			if (linea.entradaProductoId() != null) {
				CartaDetalle entrada = exigirEnCarta(carta, linea.entradaProductoId());
				PedidoDetalle hijo = new PedidoDetalle(
						entrada.getProducto(),
						linea.cantidad(),
						BigDecimal.ZERO,
						null,
						linea.comensalNumero());
				hijo.asignarPadre(padre);
				resultado.add(hijo);
			}
		}
		return resultado;
	}

	private BigDecimal precioHistorico(Carta carta, CartaDetalle oferta) {
		if (oferta.getSeccion() == SeccionCarta.MENU_CRIOLLO_SEGUNDO) {
			return carta.getDetalles().stream()
					.filter(d -> d.getSeccion() == SeccionCarta.MENU_CRIOLLO)
					.filter(d -> d.getEstado() == EstadoProductoCarta.DISPONIBLE)
					.findFirst()
					.map(CartaDetalle::precioEfectivo)
					.orElseGet(oferta::precioEfectivo);
		}
		if (oferta.getSeccion() == SeccionCarta.MENU_EJECUTIVO && !esFilaPrecioMenu(oferta)) {
			return carta.getDetalles().stream()
					.filter(d -> d.getSeccion() == SeccionCarta.MENU_EJECUTIVO)
					.filter(d -> d.getEstado() == EstadoProductoCarta.DISPONIBLE)
					.filter(PedidoService::esFilaPrecioMenu)
					.findFirst()
					.map(CartaDetalle::precioEfectivo)
					.orElseGet(oferta::precioEfectivo);
		}
		return oferta.precioEfectivo();
	}

	private static boolean esFilaPrecioMenu(CartaDetalle detalle) {
		if (detalle.getProducto().getCategoria() == CategoriaProducto.MENU) {
			return true;
		}
		String nombre = detalle.getProducto().getNombre().trim().toLowerCase(Locale.forLanguageTag("es"));
		return nombre.equals("menú ejecutivo") || nombre.equals("menu ejecutivo");
	}

	private CartaDetalle exigirEnCarta(Carta carta, Integer productoId) {
		return carta.getDetalles().stream()
				.filter(d -> Objects.equals(d.getProducto().getId(), productoId))
				.findFirst()
				.map(detalle -> {
					if (detalle.getEstado() == EstadoProductoCarta.AGOTADO) {
						throw new ReglaNegocioException("El producto está agotado y no se puede pedir");
					}
					return detalle;
				})
				.orElseThrow(() -> new ReglaNegocioException("El producto no está en la carta vigente"));
	}

	private Carta cartaVigente(Atencion atencion) {
		AmbitoCarta ambito = AmbitoCarta.desde(atencion.getTurno().getUnidad().getNombre().name())
				.orElseThrow(() -> new ReglaNegocioException("No se pudo determinar el ámbito de la carta"));
		return cartas.findByAmbitoAndVigenteTrue(ambito)
				.orElseThrow(() -> new RecursoNoEncontradoException("No hay una carta vigente para el turno"));
	}

	private Mesa exigirMesaLibre(Integer mesaId) {
		if (mesaId == null) {
			throw new ReglaNegocioException("La atención de salón requiere una mesa");
		}
		Mesa mesa = mesas.findWithZonaById(mesaId)
				.orElseThrow(() -> new RecursoNoEncontradoException("No se encontró la mesa"));
		if (!mesa.disponible()) {
			throw new ConflictoException("La mesa no está disponible");
		}
		return mesa;
	}

	private Atencion exigirAtencion(Integer id) {
		return atenciones.findWithMesaById(id)
				.orElseThrow(() -> new RecursoNoEncontradoException("No se encontró la atención"));
	}

	private Pedido exigirPedido(Integer id) {
		return pedidos.findWithDetallesById(id)
				.orElseThrow(() -> new RecursoNoEncontradoException("No se encontró el pedido"));
	}

	private Turno exigirTurnoAbierto() {
		return turnos.findFirstByEstadoInOrderByFechaAperturaDesc(TURNO_EN_CURSO)
				.orElseThrow(() -> new ReglaNegocioException("No hay un turno abierto"));
	}

	private Usuario exigirUsuario(String username) {
		return usuarios.findByUsername(Usuario.normalizarUsername(username))
				.orElseThrow(() -> new BadCredentialsException("Credenciales inválidas"));
	}

	private static TipoAtencion exigirTipo(String tipo) {
		if (tipo == null) {
			throw new ReglaNegocioException("El tipo de atención es obligatorio");
		}
		String limpio = tipo.trim().toUpperCase().replace(' ', '_');
		if ("SALON".equals(limpio) || "MESA".equals(limpio)) {
			return TipoAtencion.MESA;
		}
		if ("PARA_LLEVAR".equals(limpio)) {
			return TipoAtencion.PARA_LLEVAR;
		}
		throw new ReglaNegocioException("El tipo debe ser MESA o PARA_LLEVAR");
	}
}
