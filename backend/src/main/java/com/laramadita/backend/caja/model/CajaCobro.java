package com.laramadita.backend.caja.model;

import com.laramadita.backend.pedidos.model.Atencion;
import com.laramadita.backend.usuarios.model.Usuario;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.hibernate.annotations.Nationalized;

@Entity @Table(name = "caja_cobros")
public class CajaCobro {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) @Column(name = "cobro_id") private Integer id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "atencion_id", nullable = false) private Atencion atencion;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "caja_sesion_id", nullable = false) private CajaSesion sesion;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "usuario_id", nullable = false) private Usuario usuario;
    @Nationalized @Column(name = "clave_operacion", length = 36, nullable = false) private String clave;
    @Nationalized @Column(length = 64, nullable = false) private String huella;
    @Column(name = "monto", precision = 12, scale = 2, nullable = false) private BigDecimal monto;
    @Column(name = "efectivo_recibido", precision = 12, scale = 2, nullable = false) private BigDecimal recibido;
    @Column(precision = 12, scale = 2, nullable = false) private BigDecimal vuelto;
    @Column(name = "fecha_cobro", nullable = false) private LocalDateTime fecha;
    protected CajaCobro() {}
    public CajaCobro(Atencion atencion, CajaSesion sesion, Usuario usuario, String clave, String huella,
            BigDecimal monto, BigDecimal recibido, BigDecimal vuelto) {
        this.atencion = atencion; this.sesion = sesion; this.usuario = usuario; this.clave = clave; this.huella = huella;
        this.monto = monto; this.recibido = recibido; this.vuelto = vuelto; fecha = LocalDateTime.now(ZoneOffset.UTC).withNano(0);
    }
    public Integer getId() { return id; }
    public Atencion getAtencion() { return atencion; }
    public CajaSesion getSesion() { return sesion; }
    public Usuario getUsuario() { return usuario; }
    public String getHuella() { return huella; }
    public BigDecimal getMonto() { return monto; }
    public BigDecimal getRecibido() { return recibido; }
    public BigDecimal getVuelto() { return vuelto; }
    public LocalDateTime getFecha() { return fecha; }
}
