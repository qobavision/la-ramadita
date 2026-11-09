package com.laramadita.backend.seguridad.service;
import com.laramadita.backend.seguridad.api.dto.LoginResponse;
import com.laramadita.backend.turnos.service.TurnoService;
import com.laramadita.backend.usuarios.api.dto.UsuarioResponse;
import com.laramadita.backend.usuarios.model.Usuario;
import java.time.*;
import java.util.List;
import org.springframework.stereotype.Service;

/** Solo se invoca desde la verificación satisfactoria del segundo factor, en su transacción. */
@Service
public class SesionAutenticadaService {
    private final JwtService jwt;private final TurnoService turnos;private final Clock reloj;
    public SesionAutenticadaService(JwtService jwt,TurnoService turnos,Clock reloj) { this.jwt=jwt;this.turnos=turnos;this.reloj=reloj; }
    public LoginResponse crear(Usuario usuario,List<String> recuperacion) {
        if(!usuario.isMfaActivo()||!usuario.puedeIniciarSesion())throw new IllegalStateException("Falta verificar el segundo factor.");
        usuario.registrarUltimoAcceso(LocalDateTime.ofInstant(reloj.instant(),ZoneOffset.UTC));
        turnos.registrarIngresoSiHayTurno(usuario);
        var token=jwt.emitir(usuario);
        return new LoginResponse(token.valor(),"Bearer",token.expiraEn(),UsuarioResponse.de(usuario,turnos.funcionActualDe(usuario)),recuperacion);
    }
}

