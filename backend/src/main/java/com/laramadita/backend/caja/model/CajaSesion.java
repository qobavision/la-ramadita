package com.laramadita.backend.caja.model;

import com.laramadita.backend.turnos.model.Turno;
import com.laramadita.backend.usuarios.model.Usuario;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.hibernate.annotations.Nationalized;

@Entity
@Table(name = "caja_sesiones")
public class CajaSesion {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) @Column(name = "caja_sesion_id")
    private Integer id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "turno_id", nullable = false)
    private Turno turno;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "usuario_apertura_id", nullable = false)
    private Usuario usuario;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "usuario_cierre_id")
    private Usuario cerradoPor;
    @Column(name = "fecha_apertura", nullable = false) private LocalDateTime apertura;
    @Column(name = "fecha_cierre") private LocalDateTime cierre;
    @Column(name = "monto_inicial", precision = 12, scale = 2, nullable = false) private BigDecimal fondo;
    @Column(name = "efectivo_esperado", precision = 12, scale = 2) private BigDecimal esperado;
    @Column(name = "efectivo_real", precision = 12, scale = 2) private BigDecimal contado;
    @Nationalized @Column(name = "observacion_cierre", length = 500) private String observacion;
    @Nationalized @Column(name = "estado", length = 20, nullable = false) private String estado;
    protected CajaSesion() {}
    public CajaSesion(Turno turno, Usuario usuario, BigDecimal fondo) {
        this.turno = turno; this.usuario = usuario; this.fondo = fondo;
        apertura = LocalDateTime.now(ZoneOffset.UTC).withNano(0); estado = "ABIERTA";
    }
    public void cerrar(Usuario actor, BigDecimal esperado, BigDecimal contado, String observacion) {
        this.cerradoPor = actor; this.esperado = esperado; this.contado = contado;
        this.observacion = observacion; cierre = LocalDateTime.now(ZoneOffset.UTC).withNano(0); estado = "CERRADA";
    }
    public Integer getId() { return id; }
    public Turno getTurno() { return turno; }
    public Usuario getUsuario() { return usuario; }
    public Usuario getCerradoPor() { return cerradoPor; }
    public LocalDateTime getApertura() { return apertura; }
    public LocalDateTime getCierre() { return cierre; }
    public BigDecimal getFondo() { return fondo; }
    public BigDecimal getEsperado() { return esperado; }
    public BigDecimal getContado() { return contado; }
    public String getObservacion() { return observacion; }
    public boolean abierta() { return "ABIERTA".equals(estado); }
}
