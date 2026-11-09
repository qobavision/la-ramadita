package com.laramadita.backend.seguridad.service;
import com.laramadita.backend.seguridad.api.dto.*;
import com.laramadita.backend.seguridad.mfa.*;
import com.laramadita.backend.usuarios.api.dto.UsuarioResponse;
import com.laramadita.backend.usuarios.model.Usuario;
import com.laramadita.backend.usuarios.repository.UsuarioRepository;
import com.laramadita.backend.turnos.service.TurnoService;
import org.springframework.security.authentication.*;
import org.springframework.security.core.AuthenticationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** La contraseña solo autoriza un desafío temporal; no registra acceso ni emite JWT. */
@Service
public class AuthService {
    private final AuthenticationManager authenticationManager;
    private final UsuarioRepository usuarios;
    private final MfaService mfa;
    private final TurnoService turnos;
    private final LimitesLogin limites;
    public AuthService(AuthenticationManager authenticationManager,UsuarioRepository usuarios,MfaService mfa,TurnoService turnos,LimitesLogin limites) {
        this.authenticationManager=authenticationManager;this.usuarios=usuarios;this.mfa=mfa;this.turnos=turnos;this.limites=limites;
    }
    public PasoMfaResponse login(LoginRequest request) {
        String username=Usuario.normalizarUsername(request.username());
        limites.comprobarCuenta(username);
        org.springframework.security.core.Authentication autenticacion;
        try { autenticacion=authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(username,request.password())); }
        catch(AuthenticationException e) { limites.fallar(username);throw e; }
        Usuario usuario=usuarios.findByUsername(username).filter(Usuario::puedeIniciarSesion)
            .orElseThrow(()->new BadCredentialsException("Credenciales inválidas"));
        if(!(autenticacion.getPrincipal() instanceof UsuarioDetailsService.CuentaDetalles cuenta))
            throw new BadCredentialsException("Credenciales inválidas");
        limites.correcto(username);
        return mfa.iniciar(usuario.getId(),cuenta.mfaVersion());
    }
    public LoginResponse verificar(VerificarMfaRequest request) { return mfa.verificar(request); }
    @Transactional(readOnly=true)
    public UsuarioResponse usuarioActual(String username) {
        Usuario usuario=usuarios.findByUsername(Usuario.normalizarUsername(username))
            .filter(Usuario::puedeIniciarSesion).orElseThrow(()->new BadCredentialsException("Credenciales inválidas"));
        return UsuarioResponse.de(usuario,turnos.funcionActualDe(usuario));
    }
}
