package com.laramadita.backend.pedidos.model;

import com.laramadita.backend.productos.model.Producto;
import com.laramadita.backend.productos.model.CategoriaProducto;
import com.laramadita.backend.shared.error.ReglaNegocioException;
import com.laramadita.backend.shared.error.ConflictoException;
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
import java.math.BigDecimal;
import java.time.LocalDateTime;
import org.hibernate.annotations.Nationalized;

/** Línea de un pedido. Tabla {@code dbo.pedido_detalle} de V1 + V8 + V15. */
@Entity
@Table(name = "pedido_detalle")
public class PedidoDetalle {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "pedido_detalle_id")
	private Integer id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "pedido_id", nullable = false)
	private Pedido pedido;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "producto_id", nullable = false)
	private Producto producto;

	@Column(name = "cantidad", nullable = false)
	private int cantidad;

	@Column(name = "precio_unitario", nullable = false, precision = 12, scale = 2)
	private BigDecimal precioUnitario;

	@Nationalized
	@Column(name = "observacion", length = 500)
	private String observacion;

	@Enumerated(EnumType.STRING)
	@Nationalized
	@Column(name = "estado_cocina", nullable = false, length = 20)
	private EstadoCocinaItem estadoCocina = EstadoCocinaItem.PENDIENTE;

	@Enumerated(EnumType.STRING)
	@Nationalized
	@Column(name = "estado_item", nullable = false, length = 20)
	private EstadoItemPedido estadoItem = EstadoItemPedido.ACTIVO;

	@Column(name = "comensal_numero")
	private Integer comensalNumero;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "padre_id")
	private PedidoDetalle padre;

	@Column(name = "preparado_por_usuario_id")
	private Integer preparadoPorUsuarioId;

	@Column(name = "fecha_preparado")
	private LocalDateTime fechaPreparado;

	protected PedidoDetalle() {
	}

	public PedidoDetalle(
			Producto producto,
			int cantidad,
			BigDecimal precioUnitario,
			String observacion,
			Integer comensalNumero) {
		if (cantidad < 1) {
			throw new ReglaNegocioException("La cantidad debe ser al menos 1");
		}
		if (precioUnitario == null || precioUnitario.signum() < 0) {
			throw new ReglaNegocioException("El precio histórico no es válido");
		}
		if (comensalNumero != null && comensalNumero < 1) {
			throw new ReglaNegocioException("El comensal debe ser al menos 1");
		}
		this.producto = producto;
		this.cantidad = cantidad;
		this.precioUnitario = precioUnitario;
		this.observacion = observacion == null || observacion.isBlank() ? null : observacion.trim();
		this.comensalNumero = comensalNumero;
		this.estadoCocina = EstadoCocinaItem.PENDIENTE;
		this.estadoItem = EstadoItemPedido.ACTIVO;
	}

	void asignarPedido(Pedido pedido) {
		this.pedido = pedido;
	}

	public void asignarPadre(PedidoDetalle padre) {
		this.padre = padre;
	}

	public void exigirCancelable() {
		if (estadoItem != EstadoItemPedido.ACTIVO) {
			throw new ConflictoException("El plato ya está cancelado");
		}
		if (esBebida() && pedido != null
				&& (pedido.getEstado() == EstadoPedido.ENVIADO_COCINA || pedido.getEstado() == EstadoPedido.EN_PREPARACION)) return;
		if ((pedido != null && pedido.getEstado() == EstadoPedido.EN_PREPARACION) || estadoCocina == EstadoCocinaItem.EN_PREPARACION) {
			throw new ConflictoException("El pedido ya está en preparación y no se puede anular");
		}
		if (estadoCocina != EstadoCocinaItem.PENDIENTE) {
			throw new ConflictoException("El plato ya está preparado; requiere autorización de supervisión");
		}
	}

	public boolean esBebida() {
		return producto.getCategoria() == CategoriaProducto.BEBIDA;
	}

	public void cancelar() {
		exigirCancelable();
		estadoItem = EstadoItemPedido.CANCELADO;
	}

	public void iniciarPreparacion() {
		if (estadoItem == EstadoItemPedido.ACTIVO && estadoCocina == EstadoCocinaItem.PENDIENTE) {
			estadoCocina = EstadoCocinaItem.EN_PREPARACION;
		}
	}

	public void preparar(Integer usuarioId) {
		if (estadoItem != EstadoItemPedido.ACTIVO) throw new ConflictoException("El plato está cancelado");
		if (estadoCocina == EstadoCocinaItem.PREPARADO) return;
		if (pedido.getEstado() != EstadoPedido.EN_PREPARACION || estadoCocina != EstadoCocinaItem.EN_PREPARACION) {
			throw new ConflictoException("Primero inicia la preparación del pedido");
		}
		estadoCocina = EstadoCocinaItem.PREPARADO;
		preparadoPorUsuarioId = usuarioId;
		fechaPreparado = LocalDateTime.now(java.time.ZoneOffset.UTC);
	}

	public Integer getId() {
		return id;
	}

	public Pedido getPedido() {
		return pedido;
	}

	public Producto getProducto() {
		return producto;
	}

	public int getCantidad() {
		return cantidad;
	}

	public BigDecimal getPrecioUnitario() {
		return precioUnitario;
	}

	public String getObservacion() {
		return observacion;
	}

	public EstadoCocinaItem getEstadoCocina() {
		return estadoCocina;
	}

	public EstadoItemPedido getEstadoItem() {
		return estadoItem;
	}

	public Integer getComensalNumero() {
		return comensalNumero;
	}

	public PedidoDetalle getPadre() {
		return padre;
	}
}
