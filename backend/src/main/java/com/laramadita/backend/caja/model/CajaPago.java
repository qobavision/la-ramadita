package com.laramadita.backend.caja.model;

import com.laramadita.backend.pedidos.model.Atencion;
import com.laramadita.backend.usuarios.model.Usuario;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import org.hibernate.annotations.Nationalized;

@Entity @Table(name = "pagos")
public class CajaPago {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) @Column(name = "pago_id") private Integer id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "atencion_id", nullable = false) private Atencion atencion;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "metodo_pago_id", nullable = false) private MetodoPagoCaja metodo;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "caja_sesion_id", nullable = false) private CajaSesion sesion;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "usuario_id", nullable = false) private Usuario usuario;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "cobro_id") private CajaCobro cobro;
    @Column(precision = 12, scale = 2, nullable = false) private BigDecimal monto;
    @Column(name = "fecha_pago", nullable = false) private LocalDateTime fecha;
    @Nationalized @Column(length = 20, nullable = false) private String estado = "CONFIRMADO";
    @Nationalized @Column(length = 300) private String observacion;
    protected CajaPago() {}
    public CajaPago(CajaCobro cobro, MetodoPagoCaja metodo, BigDecimal monto, String referencia) {
        this.cobro = cobro; this.atencion = cobro.getAtencion(); this.sesion = cobro.getSesion(); this.usuario = cobro.getUsuario();
        this.metodo = metodo; this.monto = monto; this.observacion = referencia; this.fecha = cobro.getFecha();
    }
    public Integer getId() { return id; }
    public CajaCobro getCobro() { return cobro; }
    public MetodoPagoCaja getMetodo() { return metodo; }
    public BigDecimal getMonto() { return monto; }
    public LocalDateTime getFecha() { return fecha; }
    public String getObservacion() { return observacion; }
}
