package com.laramadita.backend.supervision.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

import com.laramadita.backend.caja.repository.CajaCobroRepository;
import com.laramadita.backend.caja.repository.CajaSesionRepository;
import com.laramadita.backend.pedidos.model.EstadoPedido;
import com.laramadita.backend.pedidos.repository.AtencionRepository;
import com.laramadita.backend.pedidos.repository.PedidoRepository;
import com.laramadita.backend.supervision.api.OperacionResponse;
import com.laramadita.backend.turnos.repository.TurnoRepository;
import com.laramadita.backend.zonas.repository.MesaRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class OperacionServiceTest {

	@Mock TurnoRepository turnos;
	@Mock AtencionRepository atenciones;
	@Mock PedidoRepository pedidos;
	@Mock MesaRepository mesas;
	@Mock CajaSesionRepository sesiones;
	@Mock CajaCobroRepository cobros;

	@Test
	void sinTurnoConservaVentasDelDiaYNoInventaCajasNiCocina() {
		when(turnos.findFirstByEstadoInOrderByFechaAperturaDesc(any())).thenReturn(Optional.empty());
		when(cobros.sumarMontoEntre(any(), any())).thenReturn(new BigDecimal("48.50"));
		when(pedidos.contarPreparadosEntre(eq(EstadoPedido.PREPARADO), any(), any())).thenReturn(3L);
		when(mesas.findAllByOrderByZona_NombreAscIdAsc()).thenReturn(List.of());
		OperacionService service = new OperacionService(
				turnos, atenciones, pedidos, mesas, sesiones, cobros,
				Clock.fixed(Instant.parse("2026-11-06T16:53:00Z"), ZoneOffset.UTC));
		OperacionResponse r = service.actual();
		assertThat(r.pedidosEnCurso()).isZero();
		assertThat(r.pedidosAtendidos()).isEqualTo(3);
		assertThat(r.ventas()).isEqualByComparingTo("48.50");
		assertThat(r.cajas()).isEmpty();
		assertThat(r.cocina()).isEmpty();
		assertThat(r.mesas()).isEmpty();
	}

	@Test
	void elTiempoCuentaMinutosDesdeElEnvio() {
		assertThat(OperacionService.tiempo(
				LocalDateTime.of(2026, 11, 6, 16, 0),
				LocalDateTime.of(2026, 11, 6, 16, 8))).isEqualTo("8 min");
	}
}
