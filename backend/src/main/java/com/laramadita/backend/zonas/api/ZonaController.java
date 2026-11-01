package com.laramadita.backend.zonas.api;

import com.laramadita.backend.zonas.api.dto.MesaResponse;
import com.laramadita.backend.zonas.api.dto.ZonaRequest;
import com.laramadita.backend.zonas.api.dto.ZonaResponse;
import com.laramadita.backend.zonas.service.ZonaService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class ZonaController {

	private static final String ADMIN_SUPER = "hasAnyRole('ADMINISTRADOR','SUPERVISOR')";
	private static final String OPERATIVO = "hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO')";

	private final ZonaService service;

	public ZonaController(ZonaService service) {
		this.service = service;
	}

	@GetMapping("/zonas")
	@PreAuthorize(OPERATIVO)
	public List<ZonaResponse> listar() {
		return service.listar();
	}

	@PostMapping("/zonas")
	@PreAuthorize(ADMIN_SUPER)
	public ResponseEntity<ZonaResponse> crear(@Valid @RequestBody ZonaRequest request) {
		ZonaResponse creada = service.crear(request);
		return ResponseEntity.created(URI.create("/api/v1/zonas/" + creada.id())).body(creada);
	}

	@PutMapping("/zonas/{id}")
	@PreAuthorize(ADMIN_SUPER)
	public ZonaResponse actualizar(@PathVariable Integer id, @Valid @RequestBody ZonaRequest request) {
		return service.actualizar(id, request);
	}

	@PatchMapping("/zonas/{id}/activo")
	@PreAuthorize(ADMIN_SUPER)
	public ZonaResponse activo(@PathVariable Integer id) {
		return service.cambiarActivo(id);
	}

	@DeleteMapping("/zonas/{id}")
	@PreAuthorize(ADMIN_SUPER)
	public ResponseEntity<Void> eliminar(@PathVariable Integer id) {
		service.eliminar(id);
		return ResponseEntity.noContent().build();
	}

	@GetMapping("/mesas")
	@PreAuthorize(OPERATIVO)
	public List<MesaResponse> mesas() {
		return service.listarMesas();
	}
}
