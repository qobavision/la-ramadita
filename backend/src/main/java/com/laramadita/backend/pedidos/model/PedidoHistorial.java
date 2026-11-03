package com.laramadita.backend.pedidos.model;

import com.laramadita.backend.usuarios.model.Usuario;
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
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.hibernate.annotations.Nationalized;

/** Trazabilidad de cambios. Tabla {@code dbo.pedido_historial} de V1. */
@Entity
@Table(name = "pedido_historial")
public class PedidoHistorial {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "historial_id")
	private Integer id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "pedido_detalle_id", nullable = false)
	private PedidoDetalle detalle;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "usuario_id", nullable = false)
	private Usuario usuario;

	@Enumerated(EnumType.STRING)
	@Nationalized
	@Column(name = "tipo_evento", nullable = false, length = 30)
	private TipoEventoPedido tipoEvento;

	@Column(name = "cantidad_anterior")
	private Integer cantidadAnterior;

	@Column(name = "cantidad_nueva")
	private Integer cantidadNueva;

	@Nationalized
	@Column(name = "estado_anterior", length = 30)
	private String estadoAnterior;

	@Nationalized
	@Column(name = "estado_nuevo", length = 30)
	private String estadoNuevo;

	@Nationalized
	@Column(name = "detalle_cambio", length = 500)
	private String detalleCambio;

	@Nationalized
	@Column(name = "motivo", length = 500)
	private String motivo;

	@Column(name = "fecha_evento", nullable = false)
	private LocalDateTime fechaEvento;

	protected PedidoHistorial() {
	}

	public PedidoHistorial(PedidoDetalle detalle, Usuario usuario, TipoEventoPedido tipo, String detalleCambio) {
		this.detalle = detalle;
		this.usuario = usuario;
		this.tipoEvento = tipo;
		this.detalleCambio = detalleCambio;
		this.fechaEvento = LocalDateTime.now(ZoneOffset.UTC);
	}

	public Integer getId() {
		return id;
	}

	public static PedidoHistorial cancelacion(PedidoDetalle detalle, Usuario usuario, String motivo) {
		PedidoHistorial evento = new PedidoHistorial(detalle, usuario, TipoEventoPedido.CANCELACION,
				"Cancelación de " + detalle.getProducto().getNombre());
		evento.estadoAnterior = EstadoItemPedido.ACTIVO.name();
		evento.estadoNuevo = EstadoItemPedido.CANCELADO.name();
		evento.cantidadAnterior = detalle.getCantidad();
		evento.cantidadNueva = detalle.getCantidad();
		evento.motivo = motivo == null || motivo.isBlank() ? null : motivo.trim();
		return evento;
	}

	public static PedidoHistorial cocina(PedidoDetalle detalle, Usuario usuario, EstadoCocinaItem siguiente) {
		PedidoHistorial evento = new PedidoHistorial(detalle, usuario,
				siguiente == EstadoCocinaItem.EN_PREPARACION ? TipoEventoPedido.INICIO_PREPARACION : TipoEventoPedido.PREPARACION,
				"Cocina: " + detalle.getProducto().getNombre());
		evento.estadoAnterior = detalle.getEstadoCocina().name();
		evento.estadoNuevo = siguiente.name();
		evento.cantidadAnterior = detalle.getCantidad();
		evento.cantidadNueva = detalle.getCantidad();
		return evento;
	}
}
