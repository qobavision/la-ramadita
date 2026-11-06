package com.laramadita.backend.pedidos.model;

import com.laramadita.backend.shared.error.ReglaNegocioException;
import com.laramadita.backend.shared.texto.TextoDescriptivo;
import com.laramadita.backend.turnos.model.Turno;
import com.laramadita.backend.usuarios.model.Usuario;
import com.laramadita.backend.zonas.model.Mesa;
import com.laramadita.backend.zonas.model.Zona;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.annotations.Nationalized;

/** Visita de mesa o para llevar. Tabla {@code dbo.atenciones} de V1 + V15. */
@Entity
@Table(name = "atenciones")
public class Atencion {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "atencion_id")
	private Integer id;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "mesa_id")
	private Mesa mesa;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "zona_despacho_id")
	private Zona zonaDespacho;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "turno_id", nullable = false)
	private Turno turno;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "mesero_id", nullable = false)
	private Usuario mesero;

	@Enumerated(EnumType.STRING)
	@Nationalized
	@Column(name = "tipo_atencion", nullable = false, length = 20)
	private TipoAtencion tipo;

	@Column(name = "fecha_inicio", nullable = false)
	private LocalDateTime fechaInicio;

	@Column(name = "fecha_fin")
	private LocalDateTime fechaFin;

	@Enumerated(EnumType.STRING)
	@Nationalized
	@Column(name = "estado", nullable = false, length = 30)
	private EstadoAtencion estado = EstadoAtencion.ABIERTA;

	@Nationalized
	@Column(name = "nombre_cliente", length = 120)
	private String nombreCliente;

	@Column(name = "cantidad_comensales")
	private Integer cantidadComensales;

	@OneToMany(mappedBy = "atencion")
	private List<Pedido> pedidos = new ArrayList<>();

	protected Atencion() {
	}

	public static Atencion deMesa(Turno turno, Usuario mesero, Mesa mesa, int comensales) {
		Atencion atencion = nueva(turno, mesero, TipoAtencion.MESA, comensales);
		atencion.mesa = mesa;
		return atencion;
	}

	public static Atencion paraLlevar(Turno turno, Usuario mesero, String nombreCliente, int comensales) {
		Atencion atencion = nueva(turno, mesero, TipoAtencion.PARA_LLEVAR, comensales);
		atencion.nombrar(nombreCliente);
		return atencion;
	}

	private static Atencion nueva(Turno turno, Usuario mesero, TipoAtencion tipo, int comensales) {
		Atencion atencion = new Atencion();
		atencion.turno = turno;
		atencion.mesero = mesero;
		atencion.tipo = tipo;
		atencion.fechaInicio = LocalDateTime.now(ZoneOffset.UTC);
		atencion.estado = EstadoAtencion.ABIERTA;
		atencion.cambiarComensales(comensales);
		return atencion;
	}

	public void nombrar(String nombre) {
		if (nombre == null || nombre.isBlank()) {
			this.nombreCliente = null;
			return;
		}
		this.nombreCliente = TextoDescriptivo.normalizar(nombre);
	}

	public void cambiarComensales(int comensales) {
		if (comensales < 1) {
			throw new ReglaNegocioException("Debe haber al menos un comensal");
		}
		this.cantidadComensales = comensales;
	}

	public boolean estaAbierta() {
		return fechaFin == null && estado.abierta();
	}

	public boolean cocinaPendiente() {
		return cocinaPendienteEn(pedidos);
	}

	public void sincronizarCobro(List<Pedido> pedidos) {
		if (!estaAbierta()) {
			return;
		}
		if (cocinaPendienteEn(pedidos)) {
			reanudarServicio();
			return;
		}
		boolean hayConsumoListo = pedidos.stream()
				.anyMatch(p -> p.getEstado() == EstadoPedido.PREPARADO
						&& p.getDetalles().stream().anyMatch(d -> d.getEstadoItem() == EstadoItemPedido.ACTIVO));
		if (hayConsumoListo) {
			marcarPorCobrar();
		} else {
			reanudarServicio();
		}
	}

	private static boolean cocinaPendienteEn(List<Pedido> pedidos) {
		return pedidos.stream()
				.filter(p -> p.getFechaEnvio() != null)
				.anyMatch(p -> (p.getEstado() == EstadoPedido.ENVIADO_COCINA || p.getEstado() == EstadoPedido.EN_PREPARACION)
						&& p.getDetalles().stream().anyMatch(d -> d.getEstadoItem() == EstadoItemPedido.ACTIVO));
	}

	private void reanudarServicio() {
		if (estado != EstadoAtencion.PENDIENTE_PAGO) {
			return;
		}
		estado = EstadoAtencion.ABIERTA;
		if (mesa != null) {
			mesa.reanudarServicio();
		}
	}

	private void marcarPorCobrar() {
		estado = EstadoAtencion.PENDIENTE_PAGO;
		if (mesa != null) {
			mesa.marcarPorCobrar();
		}
	}

	public void afiliarDespacho(Zona zona) {
		if (mesa != null || zonaDespacho != null || zona == null || !zona.isActivo()) {
			return;
		}
		this.zonaDespacho = zona;
	}

	public void cerrarPorTurnoFinalizado() {
		this.estado = EstadoAtencion.CERRADA;
		this.fechaFin = LocalDateTime.now(ZoneOffset.UTC);
		if (mesa != null) {
			mesa.liberar();
		}
	}

	/** Caja invoca esto dentro de la misma transacción que confirma saldo cero. */
	public void cerrarPorPago() {
		if (!estaAbierta() || estado != EstadoAtencion.PENDIENTE_PAGO) {
			throw new ReglaNegocioException("La atención todavía no está lista para cobrar");
		}
		this.estado = EstadoAtencion.CERRADA;
		this.fechaFin = LocalDateTime.now(ZoneOffset.UTC);
		if (mesa != null) mesa.liberar();
	}

	public String etiquetaOperativa() {
		if (mesa != null && mesa.getNumero() != null && !mesa.getNumero().isBlank()) {
			return "Mesa " + mesa.getNumero();
		}
		if (nombreCliente != null && !nombreCliente.isBlank()) {
			return "Para llevar " + nombreCliente;
		}
		String codigo = codigoVisual();
		return codigo == null ? "Para llevar" : "Para llevar " + codigo;
	}

	public void cerrarSinConsumo() {
		if (!estaAbierta() || estado != EstadoAtencion.ABIERTA || (tipo == TipoAtencion.MESA && mesa == null)) {
			throw new ReglaNegocioException("Solo se puede cerrar una atención abierta sin consumo");
		}
		this.estado = EstadoAtencion.CERRADA;
		this.fechaFin = LocalDateTime.now(ZoneOffset.UTC);
		if (tipo == TipoAtencion.MESA) {
			mesa.liberar();
		}
	}

	public String codigoVisual() {
		return id == null ? null : "#" + String.format("%03d", id);
	}

	public Integer getId() {
		return id;
	}

	public Mesa getMesa() {
		return mesa;
	}

	public Zona getZonaDespacho() {
		return zonaDespacho;
	}

	public Turno getTurno() {
		return turno;
	}

	public Usuario getMesero() {
		return mesero;
	}

	public TipoAtencion getTipo() {
		return tipo;
	}

	public LocalDateTime getFechaInicio() {
		return fechaInicio;
	}

	public LocalDateTime getFechaFin() {
		return fechaFin;
	}

	public EstadoAtencion getEstado() {
		return estado;
	}

	public String getNombreCliente() {
		return nombreCliente;
	}

	public Integer getCantidadComensales() {
		return cantidadComensales;
	}

	public List<Pedido> getPedidos() {
		return List.copyOf(pedidos);
	}
}
