package com.laramadita.backend.caja.model;

import com.laramadita.backend.usuarios.model.Usuario;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.hibernate.annotations.Nationalized;

@Entity @Table(name = "caja_movimientos")
public class CajaMovimiento {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) @Column(name = "movimiento_caja_id") private Integer id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "caja_sesion_id", nullable = false) private CajaSesion sesion;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "usuario_id", nullable = false) private Usuario usuario;
    @Nationalized @Column(length = 20, nullable = false) private String tipo;
    @Column(precision = 12, scale = 2, nullable = false) private BigDecimal monto;
    @Nationalized @Column(length = 300, nullable = false) private String motivo;
    @Column(name = "fecha_movimiento", nullable = false) private LocalDateTime fecha;
    protected CajaMovimiento() {}
    public CajaMovimiento(CajaSesion sesion, Usuario usuario, String tipo, BigDecimal monto, String motivo) {
        this.sesion = sesion; this.usuario = usuario; this.tipo = tipo; this.monto = monto; this.motivo = motivo; fecha = LocalDateTime.now(ZoneOffset.UTC).withNano(0);
    }
    public Integer getId() { return id; }
    public CajaSesion getSesion() { return sesion; }
    public Usuario getUsuario() { return usuario; }
    public String getTipo() { return tipo; }
    public BigDecimal getMonto() { return monto; }
    public String getMotivo() { return motivo; }
    public LocalDateTime getFecha() { return fecha; }
}
