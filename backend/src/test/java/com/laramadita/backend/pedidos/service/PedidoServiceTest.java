package com.laramadita.backend.pedidos.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verify;

import com.laramadita.backend.pedidos.api.dto.AtencionRequest;
import com.laramadita.backend.pedidos.api.dto.AtencionResponse;
import com.laramadita.backend.pedidos.api.dto.LineaPedidoRequest;
import com.laramadita.backend.pedidos.api.dto.PedidoRequest;
import com.laramadita.backend.pedidos.api.dto.PedidoResponse;
import com.laramadita.backend.pedidos.model.Atencion;
import com.laramadita.backend.pedidos.model.EstadoCocinaItem;
import com.laramadita.backend.pedidos.model.EstadoPedido;
import com.laramadita.backend.pedidos.model.Pedido;
import com.laramadita.backend.pedidos.repository.AtencionRepository;
import com.laramadita.backend.pedidos.repository.PedidoRepository;
import com.laramadita.backend.productos.model.AmbitoCarta;
import com.laramadita.backend.productos.model.AmbitoProducto;
import com.laramadita.backend.productos.model.Carta;
import com.laramadita.backend.productos.model.CartaDetalle;
import com.laramadita.backend.productos.model.CategoriaProducto;
import com.laramadita.backend.productos.model.EstadoProductoCarta;
import com.laramadita.backend.productos.model.Producto;
import com.laramadita.backend.productos.model.SeccionCarta;
import com.laramadita.backend.productos.repository.CartaRepository;
import com.laramadita.backend.shared.error.ConflictoException;
import com.laramadita.backend.shared.error.ReglaNegocioException;
import com.laramadita.backend.turnos.model.EstadoTurno;
import com.laramadita.backend.turnos.model.Turno;
import com.laramadita.backend.turnos.repository.TurnoRepository;
import com.laramadita.backend.unidadesnegocio.model.NombreUnidad;
import com.laramadita.backend.unidadesnegocio.model.UnidadNegocio;
import com.laramadita.backend.usuarios.model.RolNombre;
import com.laramadita.backend.usuarios.model.Usuario;
import com.laramadita.backend.usuarios.model.UsuariosFixture;
import com.laramadita.backend.zonas.model.EstadoMesa;
import com.laramadita.backend.zonas.model.Mesa;
import com.laramadita.backend.zonas.model.Zona;
import com.laramadita.backend.zonas.repository.MesaRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class PedidoServiceTest {

	@Mock
	AtencionRepository atenciones;
	@Mock
	PedidoRepository pedidosRepo;
	@Mock
	MesaRepository mesas;
	@Mock
	TurnoRepository turnos;
	@Mock
	com.laramadita.backend.usuarios.repository.UsuarioRepository usuarios;
	@Mock
	CartaRepository cartas;
	@Mock
	com.laramadita.backend.pedidos.repository.PedidoHistorialRepository historial;
	@Mock
	com.laramadita.backend.caja.repository.CajaPagoDetalleRepository pagosDetalle;

	PedidoService service;
	Usuario mesero;
	Turno turno;
	Mesa mesa;
	Carta carta;
	Producto ceviche;
	Producto lomo;
	Producto agotado;
	Producto entrada;
	Producto segundo;

	@BeforeEach
	void preparar() {
		service = new PedidoService(atenciones, pedidosRepo, mesas, turnos, usuarios, cartas, historial, evento -> {}, pagosDetalle);
		mesero = UsuariosFixture.usuario(7, "mesero.uno", RolNombre.MESERO, true);
		turno = turnoAbierto();
		mesa = mesaLibre(5, "5", "Segundo Piso");
		ceviche = producto(11, "Ceviche", CategoriaProducto.PLATO_MARINO, "32.00");
		lomo = producto(12, "Lomo saltado", CategoriaProducto.PLATO_EJECUTIVO, "28.00");
		agotado = producto(13, "Chicha", CategoriaProducto.BEBIDA, "5.00");
		entrada = producto(21, "Papa a la huancaína", CategoriaProducto.ENTRADA, "8.00");
		segundo = producto(22, "Arroz con pollo", CategoriaProducto.SEGUNDO, "16.00");
		carta = new Carta("Carta almuerzo", AmbitoCarta.RESTAURANTE);
		carta.agregarDetalle(new CartaDetalle(ceviche, SeccionCarta.A_LA_CARTA, new BigDecimal("30.00"), EstadoProductoCarta.DISPONIBLE));
		carta.agregarDetalle(new CartaDetalle(
				producto(40, "Menú Ejecutivo", CategoriaProducto.MENU, "18.00"),
				SeccionCarta.MENU_EJECUTIVO,
				new BigDecimal("18.00"),
				EstadoProductoCarta.DISPONIBLE));
		carta.agregarDetalle(new CartaDetalle(lomo, SeccionCarta.MENU_EJECUTIVO, BigDecimal.ZERO, EstadoProductoCarta.DISPONIBLE));
		carta.agregarDetalle(new CartaDetalle(agotado, SeccionCarta.BEBIDA, new BigDecimal("5.00"), EstadoProductoCarta.AGOTADO));
		carta.agregarDetalle(new CartaDetalle(entrada, SeccionCarta.MENU_CRIOLLO_ENTRADA, new BigDecimal("8.00"), EstadoProductoCarta.DISPONIBLE));
		carta.agregarDetalle(new CartaDetalle(segundo, SeccionCarta.MENU_CRIOLLO_SEGUNDO, new BigDecimal("16.00"), EstadoProductoCarta.DISPONIBLE));
		carta.agregarDetalle(new CartaDetalle(
				producto(20, "Menú criollo", CategoriaProducto.MENU, "18.00"),
				SeccionCarta.MENU_CRIOLLO,
				new BigDecimal("18.00"),
				EstadoProductoCarta.DISPONIBLE));
		when(usuarios.findByUsername("mesero.uno")).thenReturn(Optional.of(mesero));
		when(turnos.findFirstByEstadoInOrderByFechaAperturaDesc(any())).thenReturn(Optional.of(turno));
		when(mesas.findWithZonaById(5)).thenReturn(Optional.of(mesa));
		when(cartas.findByAmbitoAndVigenteTrue(AmbitoCarta.RESTAURANTE)).thenReturn(Optional.of(carta));
		when(atenciones.findByTurnoAndEstadoInOrderByFechaInicioDesc(any(), any())).thenReturn(List.of());
		when(pedidosRepo.findByAtencion_IdOrderByFechaCreacionAsc(any())).thenReturn(List.of());
		AtomicInteger atencionSeq = new AtomicInteger(15);
		when(atenciones.save(any(Atencion.class))).thenAnswer(inv -> {
			Atencion a = inv.getArgument(0);
			if (a.getId() == null) {
				ReflectionTestUtils.setField(a, "id", atencionSeq.getAndIncrement());
			}
			return a;
		});
		when(atenciones.findWithMesaById(any())).thenAnswer(inv -> {
			Atencion a = newAtencionMesa();
			ReflectionTestUtils.setField(a, "id", inv.getArgument(0));
			return Optional.of(a);
		});
		when(atenciones.findLockedById(any())).thenAnswer(inv -> {
			Atencion a = newAtencionMesa();
			ReflectionTestUtils.setField(a, "id", inv.getArgument(0));
			return Optional.of(a);
		});
		AtomicInteger pedidoSeq = new AtomicInteger(1);
		when(pedidosRepo.saveAndFlush(any(Pedido.class))).thenAnswer(inv -> {
			Pedido p = inv.getArgument(0);
			if (p.getId() == null) {
				ReflectionTestUtils.setField(p, "id", pedidoSeq.getAndIncrement());
			}
			int i = 1;
			for (var d : p.getDetalles()) {
				if (d.getId() == null) {
					ReflectionTestUtils.setField(d, "id", i++);
				}
			}
			return p;
		});
	}

	@Test
	void mesaLibreCreaAtencionYLaOcupa() {
		when(atenciones.existsByMesa_IdAndFechaFinIsNull(5)).thenReturn(false);
		AtencionResponse r = service.crearAtencion(new AtencionRequest("MESA", 5, null, 3), "mesero.uno");
		assertThat(r.atencionId()).isEqualTo(15);
		assertThat(r.codigoVisual()).isEqualTo("#015");
		assertThat(r.tipo()).isEqualTo("MESA");
		assertThat(r.mesa().id()).isEqualTo(5);
		assertThat(r.mesa().zona()).isEqualTo("Segundo Piso");
		assertThat(r.cantidadComensales()).isEqualTo(3);
		assertThat(mesa.getEstado()).isEqualTo(EstadoMesa.OCUPADA);
	}

	@Test
	void mesaOcupadaRechazaSegundaAtencion() {
		when(atenciones.existsByMesa_IdAndFechaFinIsNull(5)).thenReturn(true);
		assertThatThrownBy(() -> service.crearAtencion(new AtencionRequest("MESA", 5, null, 1), "mesero.uno"))
				.isInstanceOf(ConflictoException.class);
	}

	@Test
	void paraLlevarCreaAtencionSinMesa() {
		AtencionResponse r = service.crearAtencion(new AtencionRequest("PARA_LLEVAR", null, "  jUaN   pÉREZ  ", 1), "mesero.uno");
		assertThat(r.tipo()).isEqualTo("PARA_LLEVAR");
		assertThat(r.mesa()).isNull();
		assertThat(r.nombreCliente()).isEqualTo("Juan Pérez");
		assertThat(r.cantidadComensales()).isEqualTo(1);
	}

	@Test
	void pedidoTomaPrecioDeLaCartaYGuardaComensalYObservacion() {
		PedidoResponse r = service.crearPedido(15, new PedidoRequest(true, List.of(
				new LineaPedidoRequest(11, 2, "Sin ají", 2, null))), "mesero.uno");
		assertThat(r.estado()).isEqualTo(EstadoPedido.ENVIADO_COCINA.name());
		assertThat(r.detalles()).hasSize(1);
		assertThat(r.detalles().getFirst().precioUnitario()).isEqualByComparingTo("30.00");
		assertThat(r.detalles().getFirst().observacion()).isEqualTo("Sin ají");
		assertThat(r.detalles().getFirst().comensalNumero()).isEqualTo(2);
		assertThat(r.detalles().getFirst().estadoCocina()).isEqualTo(EstadoCocinaItem.PENDIENTE.name());
	}

	@Test
	void criolloGuardaSegundoConPrecioDelMenuYEntradaComoHijo() {
		PedidoResponse r = service.crearPedido(15, new PedidoRequest(true, List.of(
				new LineaPedidoRequest(22, 1, null, 1, 21))), "mesero.uno");
		assertThat(r.detalles()).hasSize(2);
		assertThat(r.detalles().getFirst().productoId()).isEqualTo(22);
		assertThat(r.detalles().getFirst().precioUnitario()).isEqualByComparingTo("18.00");
		assertThat(r.detalles().get(1).productoId()).isEqualTo(21);
		assertThat(r.detalles().get(1).precioUnitario()).isEqualByComparingTo("0.00");
		assertThat(r.detalles().get(1).padreId()).isEqualTo(r.detalles().getFirst().id());
	}

	@Test
	void segundoEnvioGeneraOtroPedidoDeLaMismaAtencion() {
		PedidoResponse uno = service.crearPedido(15, new PedidoRequest(true, List.of(
				new LineaPedidoRequest(11, 1, null, 1, null))), "mesero.uno");
		PedidoResponse dos = service.crearPedido(15, new PedidoRequest(true, List.of(
				new LineaPedidoRequest(12, 1, null, 1, null))), "mesero.uno");
		assertThat(uno.id()).isNotEqualTo(dos.id());
		assertThat(uno.atencionId()).isEqualTo(15);
		assertThat(dos.atencionId()).isEqualTo(15);
	}

	@Test
	void productoAgotadoNoSePuedePedir() {
		assertThatThrownBy(() -> service.crearPedido(15, new PedidoRequest(true, List.of(
				new LineaPedidoRequest(13, 1, null, 1, null))), "mesero.uno"))
				.isInstanceOf(ReglaNegocioException.class)
				.hasMessageContaining("agotado");
	}

	@Test
	void salonSeTrataComoAtencionDeMesa() {
		when(atenciones.existsByMesa_IdAndFechaFinIsNull(5)).thenReturn(false);
		AtencionResponse r = service.crearAtencion(new AtencionRequest("SALON", 5, null, 4), "mesero.uno");
		assertThat(r.tipo()).isEqualTo("MESA");
		assertThat(r.cantidadComensales()).isEqualTo(4);
	}

	@Test
	void mesaNoDisponibleRechazaAtencion() {
		ReflectionTestUtils.setField(mesa, "estado", EstadoMesa.OCUPADA);
		assertThatThrownBy(() -> service.crearAtencion(new AtencionRequest("MESA", 5, null, 1), "mesero.uno"))
				.isInstanceOf(ConflictoException.class);
	}

	@Test
	void productoFueraDeCartaNoSePuedePedir() {
		assertThatThrownBy(() -> service.crearPedido(15, new PedidoRequest(true, List.of(
				new LineaPedidoRequest(99, 1, null, 1, null))), "mesero.uno"))
				.isInstanceOf(ReglaNegocioException.class)
				.hasMessageContaining("carta vigente");
	}

	@Test
	void ignoraElPrecioQueMandariaElCliente() {
		PedidoResponse r = service.crearPedido(15, new PedidoRequest(false, List.of(
				new LineaPedidoRequest(12, 1, null, 3, null))), "mesero.uno");
		assertThat(r.estado()).isEqualTo(EstadoPedido.BORRADOR.name());
		assertThat(r.detalles().getFirst().precioUnitario()).isEqualByComparingTo("18.00");
		assertThat(r.detalles().getFirst().comensalNumero()).isEqualTo(3);
	}

	@Test
	void ejecutivoUsaElPrecioDelMenuAunqueElPlatoVengaEnCero() {
		PedidoResponse r = service.crearPedido(15, new PedidoRequest(false, List.of(
				new LineaPedidoRequest(12, 1, null, 1, null))), "mesero.uno");
		assertThat(r.detalles().getFirst().productoId()).isEqualTo(12);
		assertThat(r.detalles().getFirst().precioUnitario()).isEqualByComparingTo("18.00");
	}

	@ParameterizedTest
	@CsvSource({ "Inca Kola,EN_PREPARACION", "Coca-Cola,EN_PREPARACION", "Chicha morada,EN_PREPARACION", "Limonada frozen,EN_PREPARACION" })
	void permiteAnularCualquierBebidaYConservaElBloqueoDelPlato(String nombre, EstadoPedido estado) {
		Pedido pedido = pedidoConBebida(nombre, estado, true);
		PedidoResponse cancelado = service.cancelarLinea(50, 51, "Cambio de bebida", mesero.getUsername());
		assertThat(cancelado.detalles().getFirst().bebida()).isTrue();
		assertThat(cancelado.detalles().getFirst().estadoItem()).isEqualTo("CANCELADO");
		assertThat(cancelado.detalles().get(1).bebida()).isFalse();
		assertThat(cancelado.detalles().get(1).estadoItem()).isEqualTo("ACTIVO");
		assertThat(cancelado.estado()).isEqualTo(estado.name());
		assertThatThrownBy(() -> service.cancelarLinea(50, 52, "Cambio de plato", mesero.getUsername()))
				.isInstanceOf(ConflictoException.class);
		assertThatThrownBy(() -> service.cancelarLinea(50, 51, "Reintento", mesero.getUsername()))
				.isInstanceOf(ConflictoException.class);
		assertThat(pedido.getDetalles().get(1).getEstadoItem().name()).isEqualTo("ACTIVO");
		verify(historial).save(any(com.laramadita.backend.pedidos.model.PedidoHistorial.class));
	}

	@Test
	void bebidaConCobroRegistradoNoSeAnula() {
		Pedido pedido = pedidoConBebida("Inca Kola", EstadoPedido.EN_PREPARACION, true);
		when(pagosDetalle.existsByProducto_IdAndPago_Estado(51, "CONFIRMADO")).thenReturn(true);
		assertThatThrownBy(() -> service.cancelarLinea(50, 51, "Cambio", mesero.getUsername()))
				.isInstanceOf(ConflictoException.class).hasMessageContaining("cobro registrado");
		assertThat(pedido.getDetalles().getFirst().getEstadoItem().name()).isEqualTo("ACTIVO");
	}

	@Test
	void anularLaUnicaBebidaEnPreparacionPermiteCerrarSinConsumoAlSalir() {
		Pedido pedido = pedidoConBebida("Limonada", EstadoPedido.EN_PREPARACION, false);
		assertThat(service.cancelarLinea(50, 51, "Cambio", mesero.getUsername()).estado()).isEqualTo("CANCELADO");
		assertThat(service.salirDeMesa(15, mesero.getUsername()).estado()).isEqualTo("CERRADA");
		assertThat(pedido.getAtencion().getMesa().getEstado()).isEqualTo(EstadoMesa.DISPONIBLE);
	}

	@Test
	void bebidaConCheckIndividualSeAnulaHastaConfirmarElPedidoCompleto() {
		Pedido pedido = pedidoConBebida("Chicha", EstadoPedido.EN_PREPARACION, true);
		pedido.getDetalles().getFirst().preparar(9);
		assertThat(service.cancelarLinea(50, 51, "Cambio de bebida", mesero.getUsername()).detalles().getFirst().estadoItem())
				.isEqualTo("CANCELADO");
	}

	@Test
	void confirmarElPedidoCompletoBloqueaLaBebidaSinNecesitarUnCobro() {
		Pedido pedido = pedidoConBebida("Limonada", EstadoPedido.PREPARADO, true);
		assertThatThrownBy(() -> service.cancelarLinea(50, 51, "Cambio tardío", mesero.getUsername()))
				.isInstanceOf(ConflictoException.class);
		assertThatThrownBy(() -> pedido.getDetalles().getFirst().cancelar()).isInstanceOf(ConflictoException.class);
		assertThat(pedido.getDetalles().getFirst().getEstadoItem().name()).isEqualTo("ACTIVO");
	}

	private Pedido pedidoConBebida(String nombre, EstadoPedido estado, boolean conPlato) {
		mesa.ocupar();
		Atencion atencion = newAtencionMesa();
		ReflectionTestUtils.setField(atencion, "id", 15);
		Pedido pedido = new Pedido(atencion, mesero);
		ReflectionTestUtils.setField(pedido, "id", 50);
		pedido.agregar(new com.laramadita.backend.pedidos.model.PedidoDetalle(
				producto(60, nombre, CategoriaProducto.BEBIDA, "5.00"), 1, new BigDecimal("5.00"), null, 1));
		ReflectionTestUtils.setField(pedido.getDetalles().getFirst(), "id", 51);
		if (conPlato) {
			pedido.agregar(new com.laramadita.backend.pedidos.model.PedidoDetalle(lomo, 1, new BigDecimal("28.00"), null, 1));
			ReflectionTestUtils.setField(pedido.getDetalles().get(1), "id", 52);
		}
		pedido.enviarACocina();
		pedido.iniciarPreparacion(9);
		pedido.getDetalles().forEach(d -> {
			d.iniciarPreparacion();
			if (estado == EstadoPedido.PREPARADO) d.preparar(9);
		});
		if (estado == EstadoPedido.PREPARADO) pedido.completarSiEstaListo();
		atencion.sincronizarCobro(List.of(pedido));
		when(atenciones.findLockedById(15)).thenReturn(Optional.of(atencion));
		when(pedidosRepo.findAtencionIdById(50)).thenReturn(Optional.of(15));
		when(pedidosRepo.findWithDetallesById(50)).thenReturn(Optional.of(pedido));
		when(pedidosRepo.findByAtencion_IdOrderByFechaCreacionAsc(15)).thenReturn(List.of(pedido));
		return pedido;
	}

	private Atencion newAtencionMesa() {
		return Atencion.deMesa(turno, mesero, mesa, 2);
	}

	private static Turno turnoAbierto() {
		UnidadNegocio unidad;
		try {
			var constructor = UnidadNegocio.class.getDeclaredConstructor();
			constructor.setAccessible(true);
			unidad = constructor.newInstance();
		} catch (ReflectiveOperationException e) {
			throw new IllegalStateException(e);
		}
		ReflectionTestUtils.setField(unidad, "id", 1);
		ReflectionTestUtils.setField(unidad, "nombre", NombreUnidad.RESTAURANTE);
		Turno turno = new Turno(unidad, null);
		ReflectionTestUtils.setField(turno, "id", 3);
		ReflectionTestUtils.setField(turno, "estado", EstadoTurno.ABIERTO);
		return turno;
	}

	private static Mesa mesaLibre(int id, String numero, String zonaNombre) {
		Zona zona = new Zona(zonaNombre, 1, 1);
		ReflectionTestUtils.setField(zona, "id", 2);
		zona.sincronizarMesas(1);
		Mesa mesa = zona.getMesas().getFirst();
		ReflectionTestUtils.setField(mesa, "id", id);
		ReflectionTestUtils.setField(mesa, "numero", numero);
		return mesa;
	}

	private static Producto producto(int id, String nombre, CategoriaProducto categoria, String precio) {
		Producto p = new Producto(nombre, categoria, AmbitoProducto.RESTAURANTE, new BigDecimal(precio));
		ReflectionTestUtils.setField(p, "id", id);
		return p;
	}
}
