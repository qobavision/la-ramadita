package com.laramadita.backend.seguridad.mfa;
public class MfaInvalidoException extends org.springframework.security.authentication.BadCredentialsException {
    public MfaInvalidoException(String mensaje) { super(mensaje); }
}

