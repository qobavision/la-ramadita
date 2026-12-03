package com.laramadita.backend.caja.model;

import jakarta.persistence.*;
import org.hibernate.annotations.Nationalized;

@Entity @Table(name = "metodos_pago")
public class MetodoPagoCaja {
    @Id @Column(name = "metodo_pago_id") private Integer id;
    @Nationalized @Column(length = 50, nullable = false) private String nombre;
    @Column(nullable = false) private boolean activo;
    protected MetodoPagoCaja() {}
    public Integer getId() { return id; }
    public String getNombre() { return nombre; }
    public boolean isActivo() { return activo; }
}
