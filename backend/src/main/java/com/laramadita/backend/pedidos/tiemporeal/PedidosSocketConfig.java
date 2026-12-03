package com.laramadita.backend.pedidos.tiemporeal;

import java.util.Arrays;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.*;
import org.springframework.web.socket.*;
import org.springframework.web.socket.config.annotation.*;
import org.springframework.web.socket.server.HandshakeInterceptor;
import org.springframework.web.util.UriComponentsBuilder;

@Configuration
@EnableWebSocket
public class PedidosSocketConfig implements WebSocketConfigurer {
	private final PedidosSocket socket;
	private final ConexionPedidos conexiones;
	private final String[] origenes;
	public PedidosSocketConfig(PedidosSocket socket, ConexionPedidos conexiones,
			@Value("${app.cors.allowed-origins}") String origenes) {
		this.socket = socket; this.conexiones = conexiones;
		this.origenes = Arrays.stream(origenes.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toArray(String[]::new);
	}
	@Override
	public void registerWebSocketHandlers(WebSocketHandlerRegistry registro) {
		registro.addHandler(socket, "/ws/pedidos").setAllowedOrigins(origenes).addInterceptors(new HandshakeInterceptor() {
			@Override
			public boolean beforeHandshake(ServerHttpRequest peticion, ServerHttpResponse respuesta,
					WebSocketHandler handler, Map<String, Object> atributos) {
				String ticket = UriComponentsBuilder.fromUri(peticion.getURI()).build().getQueryParams().getFirst("ticket");
				String usuario = conexiones.consumir(ticket);
				if (usuario == null) { respuesta.setStatusCode(HttpStatus.UNAUTHORIZED); return false; }
				atributos.put("username", usuario);
				return true;
			}
			@Override
			public void afterHandshake(ServerHttpRequest p, ServerHttpResponse r, WebSocketHandler h, Exception e) { }
		});
	}
}
