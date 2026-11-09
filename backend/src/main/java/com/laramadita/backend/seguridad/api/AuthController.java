package com.laramadita.backend.seguridad.api;

import com.laramadita.backend.seguridad.api.dto.LoginRequest;
import com.laramadita.backend.seguridad.api.dto.LoginResponse;
import com.laramadita.backend.seguridad.api.dto.PasoMfaResponse;
import com.laramadita.backend.seguridad.api.dto.VerificarMfaRequest;
import com.laramadita.backend.seguridad.mfa.LimitesLogin;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.http.CacheControl;
import com.laramadita.backend.seguridad.service.AuthService;
import com.laramadita.backend.usuarios.api.dto.UsuarioResponse;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

	private final AuthService service;
	private final LimitesLogin limites;

	public AuthController(AuthService service,LimitesLogin limites) {
		this.service = service;
        this.limites = limites;
	}

	/** Público. La contraseña correcta solo devuelve un desafío temporal MFA, nunca un JWT. */
	@PostMapping("/login")
	public ResponseEntity<PasoMfaResponse> login(@Valid @RequestBody LoginRequest request,HttpServletRequest http) {
        limites.solicitud(http.getRemoteAddr());
		return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.login(request));
	}

    @PostMapping("/mfa/verificar")
    public ResponseEntity<LoginResponse> verificar(@Valid @RequestBody VerificarMfaRequest request,HttpServletRequest http) {
        limites.solicitud(http.getRemoteAddr());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.verificar(request));
    }

	/** Requiere token. Útil para que el frontend recupere la sesión actual. */
	@GetMapping("/me")
	public UsuarioResponse me(Authentication auth) {
		return service.usuarioActual(auth.getName());
	}
}
