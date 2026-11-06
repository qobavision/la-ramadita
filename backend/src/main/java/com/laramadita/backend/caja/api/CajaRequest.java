package com.laramadita.backend.caja.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;

public final class CajaRequest {
    private CajaRequest() {}
    public record Parte(@NotBlank @Pattern(regexp="Efectivo|Yape|Plin|Tarjeta|Transferencia") String metodo,
            @NotNull @Min(1) @Max(999999999999L) Long importe, @Size(max=300) String referencia) {}
    public record Seleccion(@NotBlank @Pattern(regexp="[1-9][0-9]*") String productoId, @Min(1) int cantidad) {}
    public record Cobrar(@NotNull UUID claveOperacion, @NotNull @Min(1) @Max(999999999999L) Long importe,
            @NotNull @Size(min=1,max=5) List<@NotNull @Valid Parte> partes,
            @NotNull @Min(0) @Max(999999999999L) Long recibido,
            @Size(min=1,max=300) List<@NotNull @Valid Seleccion> productos,
            @Size(max=150) String cliente, @Pattern(regexp="^$|[0-9]{8}") String documento) {}
    public record Apertura(@NotNull @Min(0) @Max(999999999999L) Long fondo) {}
    public record Movimiento(@NotBlank @Pattern(regexp="Ingreso|Egreso") String tipo,
            @NotNull @Min(1) @Max(999999999999L) Long importe, @NotBlank @Size(max=300) String motivo) {}
    public record Cierre(@NotNull @Min(0) @Max(999999999999L) Long contado, @Size(max=500) String observacion) {}
}
