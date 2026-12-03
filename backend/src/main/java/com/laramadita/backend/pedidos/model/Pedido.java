package com.laramadita.backend.pedidos.model;

import com.laramadita.backend.shared.error.ReglaNegocioException;
import com.laramadita.backend.usuarios.model.Usuario;
import jakarta.persistence.CascadeType;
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
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.annotations.Nationalized;

/** Envío a cocina. Tabla {@code dbo.pedidos} de V1. */
@Entity
@Table(name = "pedidos")
public class Pedido {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "pedido_id")
	private Integer id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "atencion_id", nullable = false)
	private Atencion atencion;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "usuario_id", nullable = false)
	private Usuario usuario;

	@Column(name = "fecha_creacion", nullable = false)
	private LocalDateTime fechaCreacion;

	@Column(name = "fecha_envio")
	private LocalDateTime fechaEnvio;

	@Column(name = "fecha_inicio_preparacion")
	private LocalDateTime fechaInicioPreparacion;

	@Column(name = "iniciado_por_usuario_id")
	private Integer iniciadoPorUsuarioId;

	@Column(name = "fecha_preparado")
	private LocalDateTime fechaPreparado;

	@Enumerated(EnumType.STRING)
	@Nationalized
	@Column(name = "estado", nullable = false, length = 30)
	private EstadoPedido estado = EstadoPedido.BORRADOR;

	@OneToMany(mappedBy = "pedido", cascade = CascadeType.ALL, orphanRemoval = true)
	@OrderBy("id ASC")
	private List<PedidoDetalle> detalles = new ArrayList<>();

	protected Pedido() {
	}

	public Pedido(Atencion atencion, Usuario usuario) {
		this.atencion = atencion;
		this.usuario = usuario;
		this.fechaCreacion = LocalDateTime.now(ZoneOffset.UTC);
		this.estado = EstadoPedido.BORRADOR;
	}

	public void agregar(PedidoDetalle detalle) {
		detalle.asignarPedido(this);
		this.detalles.add(detalle);
	}

	public void reemplazarDetalles(List<PedidoDetalle> lineas) {
		exigirBorrador();
		this.detalles.clear();
		for (PedidoDetalle linea : lineas) {
			agregar(linea);
		}
	}

	/** El servicio hace flush antes de quitar los padres por la FK padre_id. */
	public void quitarEntradasBorrador() {
		exigirBorrador();
		detalles.removeIf(d -> d.getPadre() != null);
	}

	public void enviarACocina() {
		exigirBorrador();
		if (detalles.isEmpty()) {
			throw new ReglaNegocioException("No hay productos para enviar a cocina");
		}
		this.estado = EstadoPedido.ENVIADO_COCINA;
		this.fechaEnvio = LocalDateTime.now(ZoneOffset.UTC).withNano(0);
	}

	public void iniciarPreparacion(Integer usuarioId) {
		if (estado == EstadoPedido.EN_PREPARACION || estado == EstadoPedido.PREPARADO || estado == EstadoPedido.CANCELADO) {
			return;
		}
		boolean pendientes = detalles.stream().anyMatch(
				d -> d.getEstadoItem() == EstadoItemPedido.ACTIVO && d.getEstadoCocina() != EstadoCocinaItem.PREPARADO);
		if (estado != EstadoPedido.ENVIADO_COCINA || !pendientes) {
			if (estado == EstadoPedido.ENVIADO_COCINA && !pendientes) {
				return;
			}
			throw new com.laramadita.backend.shared.error.ConflictoException("El pedido no tiene platos pendientes para preparar");
		}
		estado = EstadoPedido.EN_PREPARACION;
		fechaInicioPreparacion = LocalDateTime.now(ZoneOffset.UTC).withNano(0);
		iniciadoPorUsuarioId = usuarioId;
	}

	public void completarSiEstaListo() {
		if (estado == EstadoPedido.EN_PREPARACION && detalles.stream()
				.filter(d -> d.getEstadoItem() == EstadoItemPedido.ACTIVO)
				.allMatch(d -> d.getEstadoCocina() == EstadoCocinaItem.PREPARADO)) {
			estado = EstadoPedido.PREPARADO;
			fechaPreparado = LocalDateTime.now(ZoneOffset.UTC).withNano(0);
		}
	}

	public void cancelarSiEstaVacio() {
		if ((estado == EstadoPedido.ENVIADO_COCINA || estado == EstadoPedido.EN_PREPARACION || estado == EstadoPedido.PREPARADO)
				&& detalles.stream().noneMatch(d -> d.getEstadoItem() == EstadoItemPedido.ACTIVO)) {
			estado = EstadoPedido.CANCELADO;
		}
	}

	public LocalDateTime getFechaInicioPreparacion() { return fechaInicioPreparacion; }
	public Integer getIniciadoPorUsuarioId() { return iniciadoPorUsuarioId; }
	public LocalDateTime getFechaPreparado() { return fechaPreparado; }

	private void exigirBorrador() {
		if (!estado.sePuedeEditar()) {
			throw new ReglaNegocioException("Solo se puede modificar un pedido en borrador");
		}
	}

	public Integer getId() {
		return id;
	}

	public Atencion getAtencion() {
		return atencion;
	}

	public Usuario getUsuario() {
		return usuario;
	}

	public LocalDateTime getFechaCreacion() {
		return fechaCreacion;
	}

	public LocalDateTime getFechaEnvio() {
		return fechaEnvio;
	}

	public EstadoPedido getEstado() {
		return estado;
	}

	public List<PedidoDetalle> getDetalles() {
		return List.copyOf(detalles);
	}
}
