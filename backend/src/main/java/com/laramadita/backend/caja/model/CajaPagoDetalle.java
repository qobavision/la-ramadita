package com.laramadita.backend.caja.model;

import com.laramadita.backend.pedidos.model.PedidoDetalle;
import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity @Table(name = "pago_detalle")
public class CajaPagoDetalle {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) @Column(name = "pago_detalle_id") private Integer id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "pago_id", nullable = false) private CajaPago pago;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "pedido_detalle_id", nullable = false) private PedidoDetalle producto;
    @Column(name = "cantidad_pagada") private Integer cantidad;
    @Column(name = "monto_aplicado", precision = 12, scale = 2, nullable = false) private BigDecimal monto;
    protected CajaPagoDetalle() {}
    public CajaPagoDetalle(CajaPago pago, PedidoDetalle producto, BigDecimal monto) { this.pago = pago; this.producto = producto; this.monto = monto; }
    public CajaPago getPago() { return pago; }
    public PedidoDetalle getProducto() { return producto; }
    public BigDecimal getMonto() { return monto; }
}
