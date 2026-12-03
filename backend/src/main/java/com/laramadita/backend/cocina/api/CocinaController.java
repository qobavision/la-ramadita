package com.laramadita.backend.cocina.api;

import com.laramadita.backend.cocina.service.CocinaService;
import java.security.Principal;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

record PreparacionRequest(Integer zonaId) {}

@RestController
@RequestMapping("/api/v1/cocina/atenciones")
@PreAuthorize("isAuthenticated()")
public class CocinaController {
	private final CocinaService cocina;
	public CocinaController(CocinaService cocina) { this.cocina = cocina; }
	@GetMapping
	public CocinaResponse listar(Principal usuario) { return cocina.listar(usuario.getName()); }
	@PostMapping("/{id}/preparacion")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void iniciar(@PathVariable Integer id, @RequestBody(required = false) PreparacionRequest cuerpo, Principal usuario) {
		cocina.iniciar(id, usuario.getName(), cuerpo == null ? null : cuerpo.zonaId());
	}
	@PostMapping("/{id}/detalles/{detalleId}/preparado")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void preparar(@PathVariable Integer id, @PathVariable Integer detalleId, Principal usuario) {
		cocina.preparar(id, detalleId, usuario.getName());
	}
	@PostMapping("/{id}/listo")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void listo(@PathVariable Integer id, Principal usuario) { cocina.preparar(id, null, usuario.getName()); }
}
