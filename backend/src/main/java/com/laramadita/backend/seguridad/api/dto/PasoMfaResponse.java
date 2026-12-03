package com.laramadita.backend.seguridad.api.dto;
import java.time.Instant;
public record PasoMfaResponse(String estado,String desafio,Instant expiraEn,String qr,String claveManual) {
    @Override public String toString() { return "PasoMfaResponse[protegida]"; }
}

