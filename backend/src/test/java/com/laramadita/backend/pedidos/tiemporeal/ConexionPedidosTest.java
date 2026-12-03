package com.laramadita.backend.pedidos.tiemporeal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;
import com.laramadita.backend.usuarios.model.*;
import com.laramadita.backend.usuarios.repository.UsuarioRepository;
import java.time.*;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class ConexionPedidosTest {
	@Test
	void paseEsDeUnSoloUsoYNoAceptaUnUsuarioDesactivado() {
		var usuarios = mock(UsuarioRepository.class);
		var usuario = UsuariosFixture.usuario(7, "cocina.uno", RolNombre.COCINA, true);
		when(usuarios.findByUsername("cocina.uno")).thenReturn(Optional.of(usuario));
		var conexiones = new ConexionPedidos(usuarios);
		String ticket = conexiones.crear("cocina.uno").ticket();
		assertThat(conexiones.consumir(ticket)).isEqualTo("cocina.uno");
		assertThat(conexiones.consumir(ticket)).isNull();
		ticket = conexiones.crear("cocina.uno").ticket();
		usuario.desactivar();
		assertThat(conexiones.consumir(ticket)).isNull();
		assertThat(conexiones.consumir(null)).isNull();
		assertThat(conexiones.consumir("inexistente")).isNull();
	}

	@Test
	void paseVenceTreintaSegundosDespues() {
		Clock reloj = mock(Clock.class);
		when(reloj.instant()).thenReturn(Instant.parse("2026-11-03T12:00:00Z"));
		var conexiones = new ConexionPedidos(mock(UsuarioRepository.class), reloj);
		String ticket = conexiones.crear("cocina.uno").ticket();
		when(reloj.instant()).thenReturn(Instant.parse("2026-11-03T12:00:31Z"));
		assertThat(conexiones.consumir(ticket)).isNull();
	}
}
