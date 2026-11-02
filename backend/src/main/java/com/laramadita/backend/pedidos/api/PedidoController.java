package com.laramadita.backend.pedidos.api;

import com.laramadita.backend.pedidos.api.dto.AtencionPatchRequest;
import com.laramadita.backend.pedidos.api.dto.AtencionRequest;
import com.laramadita.backend.pedidos.api.dto.AtencionResponse;
import com.laramadita.backend.pedidos.api.dto.CancelarLineaRequest;
import com.laramadita.backend.pedidos.api.dto.PedidoRequest;
import com.laramadita.backend.pedidos.api.dto.PedidoResponse;
import com.laramadita.backend.pedidos.service.PedidoService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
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
@PreAuthorize("hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO')")
public class PedidoController {

	private final PedidoService service;

	public PedidoController(PedidoService service) {
		this.service = service;
	}

	@PostMapping("/atenciones")
	public ResponseEntity<AtencionResponse> crear(@Valid @RequestBody AtencionRequest request, Authentication auth) {
		AtencionResponse creada = service.crearAtencion(request, auth.getName());
		return ResponseEntity.created(URI.create("/api/v1/atenciones/" + creada.atencionId())).body(creada);
	}

	@GetMapping("/atenciones")
	public List<AtencionResponse> listar(Authentication auth) {
		return service.listarAbiertas(auth.getName());
	}

	@GetMapping("/atenciones/{id}")
	public AtencionResponse obtener(@PathVariable Integer id, Authentication auth) {
		return service.obtener(id, auth.getName());
	}

	@PatchMapping("/atenciones/{id}")
	public AtencionResponse actualizar(@PathVariable Integer id, @Valid @RequestBody AtencionPatchRequest request, Authentication auth) {
		return service.actualizarAtencion(id, request, auth.getName());
	}

	@PostMapping("/atenciones/{id}/salida")
	public AtencionResponse salirDeMesa(@PathVariable Integer id, Authentication auth) {
		return service.salirDeMesa(id, auth.getName());
	}

	@PostMapping("/atenciones/{id}/pedidos")
	public PedidoResponse crearPedido(
			@PathVariable Integer id,
			@Valid @RequestBody PedidoRequest request,
			Authentication auth) {
		return service.crearPedido(id, request, auth.getName());
	}

	@PutMapping("/pedidos/{id}")
	public PedidoResponse actualizarBorrador(@PathVariable Integer id, @Valid @RequestBody PedidoRequest request, Authentication auth) {
		return service.actualizarBorrador(id, request, auth.getName());
	}

	@PostMapping("/pedidos/{id}/envio")
	public PedidoResponse enviar(@PathVariable Integer id, Authentication auth) {
		return service.enviar(id, auth.getName());
	}

	@PostMapping("/pedidos/{id}/detalles/{detalleId}/cancelacion")
	public PedidoResponse cancelarLinea(@PathVariable Integer id, @PathVariable Integer detalleId,
			@Valid @RequestBody CancelarLineaRequest request, Authentication auth) {
		return service.cancelarLinea(id, detalleId, request.motivo(), auth.getName());
	}
}
