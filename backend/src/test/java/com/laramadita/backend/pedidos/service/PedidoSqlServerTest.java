package com.laramadita.backend.pedidos.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.laramadita.backend.empleados.model.Cargo;
import com.laramadita.backend.empleados.model.Empleado;
import com.laramadita.backend.pedidos.api.dto.*;
import com.laramadita.backend.pedidos.model.*;
import com.laramadita.backend.productos.model.*;
import com.laramadita.backend.shared.error.ConflictoException;
import com.laramadita.backend.shared.error.OperacionNoAutorizadaException;
import com.laramadita.backend.shared.error.ReglaNegocioException;
import com.laramadita.backend.turnos.model.EstadoTurno;
import com.laramadita.backend.turnos.model.Turno;
import com.laramadita.backend.turnos.repository.TurnoRepository;
import com.laramadita.backend.usuarios.model.Rol;
import com.laramadita.backend.usuarios.model.RolNombre;
import com.laramadita.backend.usuarios.model.Usuario;
import com.laramadita.backend.zonas.model.Mesa;
import com.laramadita.backend.zonas.model.Zona;
import com.laramadita.backend.zonas.model.EstadoMesa;
import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/** SQL Server real, Flyway y ddl-auto=validate. Cada caso revierte sus datos. */
@SpringBootTest
@Transactional
class PedidoSqlServerTest {

	@Autowired PedidoService service;
	@Autowired EntityManager em;
	@Autowired JdbcTemplate sql;
	@Autowired TurnoRepository turnos;
	@Autowired WebApplicationContext contexto;

	Usuario mesero;
	Usuario otro;
	Usuario admin;
	Usuario supervisor;
	Turno turno;
	Producto lomo;
	Producto aji;
	Producto entrada;
	Integer atencionId;

	@BeforeEach
	void preparar() {
		mesero = usuario(RolNombre.MESERO);
		otro = usuario(RolNombre.MESERO);
		admin = usuario(RolNombre.ADMINISTRADOR);
		supervisor = usuario(RolNombre.SUPERVISOR);
		turno = turnos.findFirstByEstadoInOrderByFechaAperturaDesc(List.of(EstadoTurno.ABIERTO, EstadoTurno.EN_CIERRE))
				.orElseThrow(() -> new IllegalStateException("Se requiere un turno abierto en SQL Server"));
		AmbitoCarta ambito = AmbitoCarta.desde(turno.getUnidad().getNombre().name()).orElseThrow();
		// Solo dentro de la transacción revertida: una carta controlada para el test.
		em.createQuery("select c from Carta c where c.ambito = :ambito and c.vigente = true", Carta.class)
				.setParameter("ambito", ambito).getResultList().forEach(Carta::quitarVigente);
		em.flush();
		lomo = producto("Lomo de prueba", CategoriaProducto.PLATO_EJECUTIVO, "26.00");
		aji = producto("Ají de prueba", CategoriaProducto.PLATO_EJECUTIVO, "22.00");
		entrada = producto("Entrada de prueba", CategoriaProducto.ENTRADA, "8.00");
		Carta carta = new Carta("Prueba de pedidos " + UUID.randomUUID(), ambito);
		carta.agregarDetalle(new CartaDetalle(lomo, SeccionCarta.MENU_EJECUTIVO, new BigDecimal("26.00"), EstadoProductoCarta.DISPONIBLE));
		carta.agregarDetalle(new CartaDetalle(aji, SeccionCarta.MENU_EJECUTIVO, new BigDecimal("22.00"), EstadoProductoCarta.DISPONIBLE));
		carta.agregarDetalle(new CartaDetalle(entrada, SeccionCarta.MENU_CRIOLLO_ENTRADA, new BigDecimal("8.00"), EstadoProductoCarta.DISPONIBLE));
		carta.marcarVigente();
		em.persist(carta);
		atencionId = nuevaAtencion(mesero);
	}

	@Test
	void borradorSeRecuperaDesdeSqlTrasVaciarLaSesionJpa() {
		PedidoResponse pedido = service.crearPedido(atencionId, request(lomo, 2, "Sin cebolla"), mesero.getUsername());
		recargar();
		AtencionResponse recuperada = service.obtener(atencionId, mesero.getUsername());
		assertThat(recuperada.pedidos()).hasSize(1);
		assertThat(recuperada.pedidos().getFirst().id()).isEqualTo(pedido.id());
		assertThat(recuperada.pedidos().getFirst().estado()).isEqualTo("BORRADOR");
		assertThat(recuperada.pedidos().getFirst().detalles().getFirst().observacion()).isEqualTo("Sin cebolla");
		assertThat(recuperada.total()).isEqualByComparingTo("52.00");
	}

	@Test
	void editaBorradorIncluidaEntradaSinViolarLaFkYPermiteVaciarlo() {
		PedidoRequest menu = new PedidoRequest(false, List.of(new LineaPedidoRequest(lomo.getId(), 1, null, 1, entrada.getId())));
		PedidoResponse pedido = service.crearPedido(atencionId, menu, mesero.getUsername());
		recargar();
		PedidoResponse editado = service.actualizarBorrador(pedido.id(), menu, mesero.getUsername());
		assertThat(editado.detalles()).hasSize(2);
		recargar();
		editado = service.actualizarBorrador(pedido.id(), request(aji, 3, "Poco ají"), mesero.getUsername());
		recargar();
		assertThat(editado.id()).isEqualTo(pedido.id());
		assertThat(service.obtener(atencionId, mesero.getUsername()).total()).isEqualByComparingTo("66.00");
		assertThat(editado.detalles().getFirst().cantidad()).isEqualTo(3);
		assertThat(editado.detalles().getFirst().observacion()).isEqualTo("Poco ají");
		service.actualizarBorrador(pedido.id(), new PedidoRequest(false, List.of()), mesero.getUsername());
		recargar();
		assertThat(service.obtener(atencionId, mesero.getUsername()).pedidos().getFirst().detalles()).isEmpty();
		assertThatThrownBy(() -> service.enviar(pedido.id(), mesero.getUsername())).isInstanceOf(ReglaNegocioException.class);
	}

	@Test
	void reutilizaElBorradorYElSegundoEnvioCreaOtroPedido() {
		PedidoResponse uno = service.crearPedido(atencionId, request(lomo, 1, null), mesero.getUsername());
		PedidoResponse mismo = service.crearPedido(atencionId, request(lomo, 2, "Sin sal"), mesero.getUsername());
		assertThat(mismo.id()).isEqualTo(uno.id());
		PedidoResponse enviado = service.enviar(uno.id(), mesero.getUsername());
		recargar();
		assertThat(enviado.estado()).isEqualTo("ENVIADO_COCINA");
		assertThat(enviado.fechaEnvio()).isNotNull();
		PedidoResponse dos = service.crearPedido(atencionId, request(aji, 1, null), mesero.getUsername());
		assertThat(dos.id()).isNotEqualTo(uno.id());
		assertThat(dos.estado()).isEqualTo("BORRADOR");
		service.enviar(dos.id(), mesero.getUsername());
		recargar();
		assertThat(service.obtener(atencionId, mesero.getUsername()).pedidos()).hasSize(2)
				.allMatch(p -> p.estado().equals("ENVIADO_COCINA"));
	}

	@Test
	void meseroSoloVeSusAtencionesYNoPuedeLeerNiModificarLasAjenas() {
		Integer ajena = nuevaAtencion(otro);
		PedidoResponse pedido = service.crearPedido(atencionId, request(lomo, 1, null), mesero.getUsername());
		assertThat(service.listarAbiertas(mesero.getUsername())).extracting(AtencionResponse::atencionId).containsExactly(atencionId);
		assertThat(service.listarAbiertas(otro.getUsername())).extracting(AtencionResponse::atencionId).containsExactly(ajena);
		assertThatThrownBy(() -> service.obtener(atencionId, otro.getUsername())).isInstanceOf(OperacionNoAutorizadaException.class);
		assertThatThrownBy(() -> service.crearPedido(atencionId, request(aji, 1, null), otro.getUsername())).isInstanceOf(OperacionNoAutorizadaException.class);
		assertThatThrownBy(() -> service.actualizarBorrador(pedido.id(), request(aji, 1, null), otro.getUsername())).isInstanceOf(OperacionNoAutorizadaException.class);
		assertThatThrownBy(() -> service.enviar(pedido.id(), otro.getUsername())).isInstanceOf(OperacionNoAutorizadaException.class);
		assertThatThrownBy(() -> service.actualizarAtencion(atencionId, new AtencionPatchRequest("Otro", 2), otro.getUsername())).isInstanceOf(OperacionNoAutorizadaException.class);
	}

	@Test
	void administradorYSupervisorConsultanTodasConSuMismaIdentidad() {
		Integer ajena = nuevaAtencion(otro);
		for (Usuario usuario : List.of(admin, supervisor)) {
			assertThat(service.listarAbiertas(usuario.getUsername())).extracting(AtencionResponse::atencionId).contains(atencionId, ajena);
			assertThat(service.obtener(atencionId, usuario.getUsername()).atencionId()).isEqualTo(atencionId);
			assertThat(service.obtener(ajena, usuario.getUsername()).atencionId()).isEqualTo(ajena);
		}
	}

	@Test
	void cancelaPendienteSinBorrarloRegistraHistorialYAgregaReemplazo() {
		PedidoResponse enviado = enviarLomo();
		Integer detalleId = enviado.detalles().getFirst().id();
		service.cancelarLinea(enviado.id(), detalleId, "Cliente cambia a ají", mesero.getUsername());
		recargar();
		AtencionResponse atencion = service.obtener(atencionId, mesero.getUsername());
		assertThat(atencion.total()).isEqualByComparingTo("0.00");
		assertThat(atencion.pedidos().getFirst().detalles().getFirst().estadoItem()).isEqualTo("CANCELADO");
		var evento = sql.queryForMap("select * from dbo.pedido_historial where pedido_detalle_id = ?", detalleId);
		assertThat(evento.get("usuario_id")).isEqualTo(mesero.getId());
		assertThat(evento.get("tipo_evento")).isEqualTo("CANCELACION");
		assertThat(evento.get("estado_anterior")).isEqualTo("ACTIVO");
		assertThat(evento.get("estado_nuevo")).isEqualTo("CANCELADO");
		assertThat(evento.get("cantidad_anterior")).isEqualTo(1);
		assertThat(evento.get("cantidad_nueva")).isEqualTo(1);
		assertThat(evento.get("motivo")).isEqualTo("Cliente cambia a ají");
		assertThat(evento.get("fecha_evento")).isNotNull();
		assertThatThrownBy(() -> service.cancelarLinea(enviado.id(), detalleId, null, mesero.getUsername())).isInstanceOf(ConflictoException.class);
		PedidoResponse reemplazo = service.crearPedido(atencionId, request(aji, 1, null), mesero.getUsername());
		service.enviar(reemplazo.id(), mesero.getUsername());
		recargar();
		assertThat(reemplazo.id()).isNotEqualTo(enviado.id());
		assertThat(service.obtener(atencionId, mesero.getUsername()).total()).isEqualByComparingTo("22.00");
	}

	@Test
	void preparadoRespondeConflictoYNoEscribeHistorial() {
		PedidoResponse enviado = enviarLomo();
		recargar();
		Integer detalleId = enviado.detalles().getFirst().id();
		sql.update("update dbo.pedido_detalle set estado_cocina = N'PREPARADO' where pedido_detalle_id = ?", detalleId);
		em.clear();
		assertThatThrownBy(() -> service.cancelarLinea(enviado.id(), detalleId, "Cambio", mesero.getUsername()))
				.isInstanceOf(ConflictoException.class).hasMessageContaining("preparado");
		assertThat(sql.queryForObject("select count(*) from dbo.pedido_historial where pedido_detalle_id = ?", Integer.class, detalleId)).isZero();
		assertThat(sql.queryForObject("select estado_item from dbo.pedido_detalle where pedido_detalle_id = ?", String.class, detalleId)).isEqualTo("ACTIVO");
	}

	@Test
	void cancelaTambienEntradaYRechazaMenuConEntradaPreparada() {
		PedidoResponse menu = service.crearPedido(atencionId, new PedidoRequest(true,
				List.of(new LineaPedidoRequest(lomo.getId(), 1, null, 1, entrada.getId()))), mesero.getUsername());
		Integer padre = menu.detalles().stream().filter(d -> d.padreId() == null).findFirst().orElseThrow().id();
		Integer hijo = menu.detalles().stream().filter(d -> d.padreId() != null).findFirst().orElseThrow().id();
		sql.update("update dbo.pedido_detalle set estado_cocina = N'PREPARADO' where pedido_detalle_id = ?", hijo);
		em.clear();
		assertThatThrownBy(() -> service.cancelarLinea(menu.id(), padre, "Cambio", mesero.getUsername())).isInstanceOf(ConflictoException.class);
		sql.update("update dbo.pedido_detalle set estado_cocina = N'PENDIENTE' where pedido_detalle_id = ?", hijo);
		em.clear();
		PedidoResponse cancelado = service.cancelarLinea(menu.id(), padre, "Cambio", mesero.getUsername());
		recargar();
		assertThat(cancelado.detalles()).hasSize(2).allMatch(d -> d.estadoItem().equals("CANCELADO"));
		assertThat(sql.queryForObject("select count(*) from dbo.pedido_historial where pedido_detalle_id in (?, ?)", Integer.class, padre, hijo)).isEqualTo(2);
	}

	@Test
	void rechazaEditarEnviadoYCancelarPorOtroMesero() {
		PedidoResponse enviado = enviarLomo();
		assertThatThrownBy(() -> service.actualizarBorrador(enviado.id(), request(aji, 1, null), mesero.getUsername())).isInstanceOf(ReglaNegocioException.class);
		assertThatThrownBy(() -> service.cancelarLinea(enviado.id(), enviado.detalles().getFirst().id(), null, otro.getUsername())).isInstanceOf(OperacionNoAutorizadaException.class);
	}

	@Test
	void endpointsValidanPropiedadRolesYConflictoPreparado() throws Exception {
		var mvc = MockMvcBuilders.webAppContextSetup(contexto).apply(springSecurity()).build();
		mvc.perform(get("/api/v1/atenciones/{id}", atencionId).with(user(mesero.getUsername()).roles("MESERO")))
				.andExpect(status().isOk());
		mvc.perform(get("/api/v1/atenciones/{id}", atencionId).with(user(otro.getUsername()).roles("MESERO")))
				.andExpect(status().isForbidden());
		for (Usuario usuario : List.of(admin, supervisor)) {
			mvc.perform(get("/api/v1/atenciones/{id}", atencionId)
					.with(user(usuario.getUsername()).roles(usuario.getRol().getNombre().name())))
					.andExpect(status().isOk());
		}
		PedidoResponse enviado = enviarLomo();
		recargar();
		Integer detalleId = enviado.detalles().getFirst().id();
		sql.update("update dbo.pedido_detalle set estado_cocina = N'PREPARADO' where pedido_detalle_id = ?", detalleId);
		em.clear();
		mvc.perform(post("/api/v1/pedidos/{id}/detalles/{detalleId}/cancelacion", enviado.id(), detalleId)
				.with(user(mesero.getUsername()).roles("MESERO"))
				.contentType("application/json").content("{\"motivo\":\"Cambio del cliente\"}"))
				.andExpect(status().isConflict());
	}

	@Test
	void atencionDeOtroTurnoNoApareceNiSeAbreParaMesero() {
		Turno anterior = new Turno(turno.getUnidad(), admin);
		anterior.cerrar(admin);
		em.persist(anterior);
		Atencion vieja = Atencion.paraLlevar(anterior, mesero, "Prueba anterior", 1);
		em.persist(vieja);
		assertThat(service.listarAbiertas(mesero.getUsername())).extracting(AtencionResponse::atencionId).containsExactly(atencionId);
		assertThatThrownBy(() -> service.obtener(vieja.getId(), mesero.getUsername())).isInstanceOf(OperacionNoAutorizadaException.class);
		assertThat(service.obtener(vieja.getId(), admin.getUsername()).atencionId()).isEqualTo(vieja.getId());
	}

	@Test
	void salidaSinPedidosLiberaMesaYCierraAtencionConFechaSinBorrarla() {
		AtencionResponse mesa = nuevaAtencionMesa();
		AtencionResponse salida = service.salirDeMesa(mesa.atencionId(), mesero.getUsername());
		recargar();
		assertThat(salida.estado()).isEqualTo("CERRADA");
		assertThat(em.find(Atencion.class, mesa.atencionId()).getFechaFin()).isNotNull();
		assertThat(em.find(Mesa.class, mesa.mesa().id()).getEstado()).isEqualTo(EstadoMesa.DISPONIBLE);
		assertThat(service.listarAbiertas(mesero.getUsername())).extracting(AtencionResponse::atencionId)
				.doesNotContain(mesa.atencionId());
	}

	@Test
	void salirConBorradorConservaMesaOcupadaYProductos() {
		AtencionResponse mesa = nuevaAtencionMesa();
		PedidoResponse borrador = service.crearPedido(mesa.atencionId(), request(lomo, 1, "Sin sal"), mesero.getUsername());
		service.salirDeMesa(mesa.atencionId(), mesero.getUsername());
		recargar();
		AtencionResponse actual = service.obtener(mesa.atencionId(), mesero.getUsername());
		assertThat(actual.estado()).isEqualTo("ABIERTA");
		assertThat(actual.pedidos().getFirst().id()).isEqualTo(borrador.id());
		assertThat(actual.pedidos().getFirst().detalles()).hasSize(1);
		assertThat(em.find(Mesa.class, mesa.mesa().id()).getEstado()).isEqualTo(EstadoMesa.OCUPADA);
	}

	@Test
	void quitarTodosLosProductosPermiteLiberarAlSalir() {
		AtencionResponse mesa = nuevaAtencionMesa();
		PedidoResponse borrador = service.crearPedido(mesa.atencionId(), request(lomo, 1, null), mesero.getUsername());
		service.actualizarBorrador(borrador.id(), new PedidoRequest(false, List.of()), mesero.getUsername());
		recargar();
		assertThat(service.salirDeMesa(mesa.atencionId(), mesero.getUsername()).estado()).isEqualTo("CERRADA");
		recargar();
		assertThat(em.find(Mesa.class, mesa.mesa().id()).getEstado()).isEqualTo(EstadoMesa.DISPONIBLE);
		assertThat(em.find(Pedido.class, borrador.id())).isNotNull();
	}

	@Test
	void siHuboEnvioNoLiberaAunqueSeCancelenTodasLasLineas() {
		AtencionResponse mesa = nuevaAtencionMesa();
		PedidoResponse pedido = service.crearPedido(mesa.atencionId(), request(lomo, 1, null), mesero.getUsername());
		PedidoResponse enviado = service.enviar(pedido.id(), mesero.getUsername());
		assertThat(service.salirDeMesa(mesa.atencionId(), mesero.getUsername()).estado()).isEqualTo("ABIERTA");
		service.cancelarLinea(enviado.id(), enviado.detalles().getFirst().id(), "Cambio del cliente", mesero.getUsername());
		PedidoResponse adicional = service.crearPedido(mesa.atencionId(), request(aji, 1, null), mesero.getUsername());
		service.actualizarBorrador(adicional.id(), new PedidoRequest(false, List.of()), mesero.getUsername());
		recargar();
		AtencionResponse salida = service.salirDeMesa(mesa.atencionId(), mesero.getUsername());
		assertThat(salida.estado()).isEqualTo("ABIERTA");
		assertThat(salida.total()).isEqualByComparingTo("0");
		assertThat(em.find(Mesa.class, mesa.mesa().id()).getEstado()).isEqualTo(EstadoMesa.OCUPADA);
	}

	@Test
	void salidaRepetidaNoLiberaLaNuevaAtencionDeEsaMesa() {
		AtencionResponse mesa = nuevaAtencionMesa();
		service.salirDeMesa(mesa.atencionId(), mesero.getUsername());
		recargar();
		AtencionResponse nueva = service.crearAtencion(new AtencionRequest("MESA", mesa.mesa().id(), null, 1), mesero.getUsername());
		service.salirDeMesa(mesa.atencionId(), mesero.getUsername());
		recargar();
		assertThat(em.find(Mesa.class, mesa.mesa().id()).getEstado()).isEqualTo(EstadoMesa.OCUPADA);
		assertThat(service.obtener(nueva.atencionId(), mesero.getUsername()).estado()).isEqualTo("ABIERTA");
	}

	@Test
	void salidaNoCierraParaLlevar() {
		assertThat(service.salirDeMesa(atencionId, mesero.getUsername()).estado()).isEqualTo("ABIERTA");
	}

	@Test
	void endpointSalidaProtegeMesaAjenaYPermiteRolesDeControl() throws Exception {
		var mvc = MockMvcBuilders.webAppContextSetup(contexto).apply(springSecurity()).build();
		AtencionResponse mesa = nuevaAtencionMesa();
		mvc.perform(post("/api/v1/atenciones/{id}/salida", mesa.atencionId())
				.with(user(otro.getUsername()).roles("MESERO"))).andExpect(status().isForbidden());
		assertThat(em.find(Mesa.class, mesa.mesa().id()).getEstado()).isEqualTo(EstadoMesa.OCUPADA);
		for (Usuario usuario : List.of(mesero, supervisor, admin)) {
			AtencionResponse propia = nuevaAtencionMesa();
			mvc.perform(post("/api/v1/atenciones/{id}/salida", propia.atencionId())
					.with(user(usuario.getUsername()).roles(usuario.getRol().getNombre().name())))
					.andExpect(status().isOk());
			assertThat(em.find(Mesa.class, propia.mesa().id()).getEstado()).isEqualTo(EstadoMesa.DISPONIBLE);
		}
	}

	private AtencionResponse nuevaAtencionMesa() {
		Zona zona = new Zona("Prueba salida " + UUID.randomUUID(), 0, 0);
		zona.sincronizarMesas(1);
		em.persist(zona);
		return service.crearAtencion(new AtencionRequest("MESA", zona.getMesas().getFirst().getId(), null, 1), mesero.getUsername());
	}

	private PedidoResponse enviarLomo() {
		PedidoResponse p = service.crearPedido(atencionId, request(lomo, 1, null), mesero.getUsername());
		return service.enviar(p.id(), mesero.getUsername());
	}

	private PedidoRequest request(Producto producto, int cantidad, String nota) {
		return new PedidoRequest(false, List.of(new LineaPedidoRequest(producto.getId(), cantidad, nota, 1, null)));
	}

	private Integer nuevaAtencion(Usuario usuario) {
		return service.crearAtencion(new AtencionRequest("PARA_LLEVAR", null, "Prueba SQL", 1), usuario.getUsername()).atencionId();
	}

	private void recargar() {
		em.flush();
		em.clear();
	}

	private Producto producto(String nombre, CategoriaProducto categoria, String precio) {
		Producto producto = new Producto(nombre, categoria, AmbitoProducto.AMBOS, new BigDecimal(precio));
		em.persist(producto);
		return producto;
	}

	private Usuario usuario(RolNombre nombre) {
		Rol rol = em.createQuery("select r from Rol r where r.nombre = :nombre", Rol.class).setParameter("nombre", nombre).getSingleResult();
		Cargo cargo = em.createQuery("select c from Cargo c", Cargo.class).setMaxResults(1).getSingleResult();
		Empleado empleado = new Empleado("Prueba", "SQL", null, null, null, cargo);
		em.persist(empleado);
		Usuario usuario = new Usuario("prueba." + UUID.randomUUID(), "hash-ficticio-prueba", empleado, rol);
		em.persist(usuario);
		return usuario;
	}
}
