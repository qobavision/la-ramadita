package com.laramadita.backend.seguridad.mfa;
public class LimiteAccesoException extends RuntimeException {
    public LimiteAccesoException() { super("Demasiados intentos. Espera unos minutos antes de volver a intentar."); }
}

