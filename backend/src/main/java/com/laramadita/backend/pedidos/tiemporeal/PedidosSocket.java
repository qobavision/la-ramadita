package com.laramadita.backend.pedidos.tiemporeal;

import java.io.IOException;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

@Component
public class PedidosSocket extends TextWebSocketHandler {
	private final ConcurrentHashMap<String, WebSocketSession> sesiones = new ConcurrentHashMap<>();
	@Override
	public void afterConnectionEstablished(WebSocketSession sesion) {
		WebSocketSession segura = new ConcurrentWebSocketSessionDecorator(sesion, 5000, 8192);
		sesiones.put(sesion.getId(), segura);
		enviar(segura); // Recupera cambios ocurridos durante la desconexión.
	}
	@Override
	public void afterConnectionClosed(WebSocketSession sesion, CloseStatus estado) { sesiones.remove(sesion.getId()); }
	@Override
	public void handleTransportError(WebSocketSession sesion, Throwable error) throws Exception {
		sesiones.remove(sesion.getId());
		sesion.close(CloseStatus.SERVER_ERROR);
	}
	@TransactionalEventListener
	public void actualizar(PedidosActualizados evento) {
		sesiones.values().forEach(sesion -> enviar(sesion, "{\"tipo\":\"PEDIDOS_ACTUALIZADOS\"}"));
	}

	@TransactionalEventListener
	public void turnoEnCierre(TurnoCierrePreparado evento) {
		sesiones.values().forEach(sesion -> enviar(sesion, "{\"tipo\":\"TURNO_EN_CIERRE\"}"));
	}

    @TransactionalEventListener
    public void imagenActualizada(com.laramadita.backend.productos.imagenes.ImagenProductoActualizada evento) {
        sesiones.values().forEach(sesion -> enviar(sesion, "{\"tipo\":\"CATALOGO_ACTUALIZADO\"}"));
    }

	private void enviar(WebSocketSession sesion) {
		enviar(sesion, "{\"tipo\":\"PEDIDOS_ACTUALIZADOS\"}");
	}

	private void enviar(WebSocketSession sesion, String json) {
		try {
			if (sesion.isOpen()) sesion.sendMessage(new TextMessage(json));
			else sesiones.remove(sesion.getId());
		} catch (IOException | RuntimeException e) {
			sesiones.remove(sesion.getId());
			try { sesion.close(CloseStatus.SERVER_ERROR); } catch (IOException ignored) { }
		}
	}
}
