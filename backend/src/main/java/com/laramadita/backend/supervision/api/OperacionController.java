package com.laramadita.backend.supervision.api;

import com.laramadita.backend.supervision.service.OperacionService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/supervision/operacion")
@PreAuthorize("hasAnyRole('ADMINISTRADOR','SUPERVISOR')")
public class OperacionController {

	private final OperacionService service;

	public OperacionController(OperacionService service) {
		this.service = service;
	}

	@GetMapping
	public OperacionResponse actual() {
		return service.actual();
	}
}
