package com.laramadita.backend.caja.model;

import com.laramadita.backend.pedidos.model.Atencion;
import com.laramadita.backend.usuarios.model.Usuario;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import org.hibernate.annotations.Nationalized;

@Entity @Table(name = "comprobantes")
public class CajaComprobante {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) @Column(name = "comprobante_id") private Integer id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "atencion_id", nullable = false) private Atencion atencion;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "pago_id") private CajaPago pago;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "cobro_id") private CajaCobro cobro;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "emitido_por_usuario_id", nullable = false) private Usuario usuario;
    @Nationalized @Column(length = 20, nullable = false) private String tipo = "BOLETA";
    @Nationalized @Column(length = 10, nullable = false) private String serie = "B001";
    @Column(nullable = false) private int numero;
    @Column(name = "fecha_emision", nullable = false) private LocalDateTime fecha;
    @Column(precision = 12, scale = 2, nullable = false) private BigDecimal total;
    @Nationalized @Column(name = "tipo_documento_cliente", length = 20) private String tipoDocumento;
    @Nationalized @Column(name = "numero_documento_cliente", length = 20) private String documento;
    @Nationalized @Column(name = "nombre_cliente", length = 150) private String cliente;
    @Nationalized @Column(name = "contenido_json", columnDefinition = "nvarchar(max)") private String contenido;
    protected CajaComprobante() {}
    public CajaComprobante(CajaCobro cobro, CajaPago primero, int numero, String cliente, String documento) {
        this.cobro = cobro; this.atencion = cobro.getAtencion(); this.pago = primero; this.usuario = cobro.getUsuario();
        this.numero = numero; this.fecha = cobro.getFecha(); this.total = cobro.getMonto(); this.cliente = cliente;
        this.documento = documento; this.tipoDocumento = documento.isEmpty() ? null : "DNI";
    }
    public void guardarContenido(String contenido) { this.contenido = contenido; }
    public Integer getId() { return id; }
    public int getNumero() { return numero; }
    public String getContenido() { return contenido; }
}
