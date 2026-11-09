package com.laramadita.backend.seguridad.api.dto;
import jakarta.validation.constraints.*;
public record VerificarMfaRequest(@NotBlank @Pattern(regexp="^[A-Za-z0-9_-]{43}$") String desafio,
        @NotBlank @Size(max=64) String codigo,boolean recuperacion) {
    @Override public String toString() { return "VerificarMfaRequest[protegida]"; }
}

