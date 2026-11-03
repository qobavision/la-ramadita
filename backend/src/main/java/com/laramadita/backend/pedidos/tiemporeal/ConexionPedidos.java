package com.laramadita.backend.pedidos.tiemporeal;

import com.laramadita.backend.usuarios.model.Usuario;
import com.laramadita.backend.usuarios.repository.UsuarioRepository;
import java.security.Principal;
import java.time.Instant;
import java.time.Clock;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

/** Credencial de un solo uso: evita incluir el JWT en la URL del WebSocket. */
@Service
public class ConexionPedidos {
	private record Pase(String username, Instant vence) {}
	private final ConcurrentHashMap<String, Pase> pases = new ConcurrentHashMap<>();
	private final UsuarioRepository usuarios;
	private final Clock reloj;
	@org.springframework.beans.factory.annotation.Autowired
	public ConexionPedidos(UsuarioRepository usuarios) { this(usuarios, Clock.systemUTC()); }
	ConexionPedidos(UsuarioRepository usuarios, Clock reloj) { this.usuarios = usuarios; this.reloj = reloj; }
	public record Respuesta(String ticket) {}

	public Respuesta crear(String username) {
		pases.entrySet().removeIf(e -> !e.getValue().vence().isAfter(reloj.instant()));
		String ticket = UUID.randomUUID().toString();
		pases.put(ticket, new Pase(username, reloj.instant().plusSeconds(30)));
		return new Respuesta(ticket);
	}

	@Transactional(readOnly = true)
	public String consumir(String ticket) {
		Pase pase = ticket == null ? null : pases.remove(ticket);
		if (pase == null || !pase.vence().isAfter(reloj.instant())) return null;
		return usuarios.findByUsername(Usuario.normalizarUsername(pase.username()))
				.filter(Usuario::puedeIniciarSesion).map(Usuario::getUsername).orElse(null);
	}

	@RestController
	@RequestMapping("/api/v1/pedidos/eventos")
	public static class Controlador {
		private final ConexionPedidos conexiones;
		public Controlador(ConexionPedidos conexiones) { this.conexiones = conexiones; }
		@PostMapping("/conexion")
		public Respuesta conectar(Principal usuario) { return conexiones.crear(usuario.getName()); }
	}
}
