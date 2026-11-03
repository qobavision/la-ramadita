package com.laramadita.backend.pedidos.tiemporeal;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import java.net.URI;
import java.net.http.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** Handshake real y avisos AFTER_COMMIT; no modifica registros de negocio. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
		properties = "app.cors.allowed-origins=http://localhost:4200")
class PedidosSocketTest {
	@LocalServerPort int puerto;
	@MockitoBean ConexionPedidos pases;
	@Autowired ApplicationEventPublisher eventos;
	@Autowired PlatformTransactionManager transacciones;

	@BeforeEach
	void preparar() {
		when(pases.consumir(anyString())).thenReturn(null);
		when(pases.consumir("valido")).thenReturn("cocina.prueba");
	}

	@Test
	void exigePaseYOrigenPermitido() {
		try (var cliente = HttpClient.newHttpClient()) {
			assertThatThrownBy(() -> cliente.newWebSocketBuilder().header("Origin", "http://localhost:4200")
					.buildAsync(uri("invalido"), new WebSocket.Listener() {}).join()).hasCauseInstanceOf(WebSocketHandshakeException.class);
			assertThatThrownBy(() -> cliente.newWebSocketBuilder().header("Origin", "https://ajeno.example")
					.buildAsync(uri("valido"), new WebSocket.Listener() {}).join()).hasCauseInstanceOf(WebSocketHandshakeException.class);
		}
	}

	@Test
	void commitNotificaYRollbackNoEnviaEstadosQueNoSeGuardaron() throws Exception {
		var mensajes = new LinkedBlockingQueue<String>();
		try (var cliente = HttpClient.newHttpClient()) {
			WebSocket socket = cliente.newWebSocketBuilder().header("Origin", "http://localhost:4200")
					.buildAsync(uri("valido"), new WebSocket.Listener() {
						@Override public void onOpen(WebSocket s) { s.request(1); }
						@Override public CompletionStage<?> onText(WebSocket s, CharSequence texto, boolean ultimo) {
							mensajes.add(texto.toString()); s.request(1); return null;
						}
					}).get(10, TimeUnit.SECONDS);
			try {
				assertThat(mensajes.poll(5, TimeUnit.SECONDS)).isEqualTo("{\"tipo\":\"PEDIDOS_ACTUALIZADOS\"}");
				var tx = new TransactionTemplate(transacciones);
				tx.executeWithoutResult(estado -> {
					eventos.publishEvent(new PedidosActualizados());
					assertThat(mensajes).isEmpty();
					estado.setRollbackOnly();
				});
				assertThat(mensajes.poll(200, TimeUnit.MILLISECONDS)).isNull();
				tx.executeWithoutResult(estado -> eventos.publishEvent(new PedidosActualizados()));
				assertThat(mensajes.poll(5, TimeUnit.SECONDS)).isEqualTo("{\"tipo\":\"PEDIDOS_ACTUALIZADOS\"}");
			} finally { socket.sendClose(WebSocket.NORMAL_CLOSURE, "Fin de prueba").join(); }
		}
	}
	private URI uri(String ticket) { return URI.create("ws://localhost:" + puerto + "/ws/pedidos?ticket=" + ticket); }
}
