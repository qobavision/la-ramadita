package com.laramadita.backend.inventario.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.laramadita.backend.compras.api.CompraController;
import com.laramadita.backend.insumos.api.InsumoController;
import com.laramadita.backend.pedidos.api.PedidoController;
import com.laramadita.backend.productos.api.CartaController;
import com.laramadita.backend.productos.api.ProductoController;
import com.laramadita.backend.productos.api.RecetaController;
import com.laramadita.backend.proveedores.api.ProveedorController;
import com.laramadita.backend.turnos.api.TurnoController;
import com.laramadita.backend.zonas.api.ZonaController;
import java.lang.reflect.Method;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

class SupervisionInventarioSeguridadTest {

	private static final String ADMIN_SUPER = "hasAnyRole('ADMINISTRADOR','SUPERVISOR')";
	private static final String OPERATIVO = "hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO')";

	@Test
	void supervisorYAdministradorPuedenUsarLosCatalogos() {
		assertThat(anotacion(InsumoController.class))
				.contains("SUPERVISOR")
				.contains("ADMINISTRADOR");
		assertThat(anotacion(ProveedorController.class))
				.contains("SUPERVISOR")
				.contains("ADMINISTRADOR");
		assertThat(anotacion(CompraController.class))
				.contains("SUPERVISOR")
				.contains("ADMINISTRADOR");
		assertThat(anotacion(InventarioMovimientoController.class))
				.contains("SUPERVISOR")
				.contains("ADMINISTRADOR");
		assertThat(anotacion(ProductoController.class)).contains("SUPERVISOR").contains("ADMINISTRADOR");
		assertThat(anotacion(RecetaController.class)).contains("SUPERVISOR").contains("ADMINISTRADOR");
		assertThat(metodo(CartaController.class, "crear")).contains("SUPERVISOR").contains("ADMINISTRADOR");
		assertThat(metodo(ZonaController.class, "crear")).contains("SUPERVISOR").contains("ADMINISTRADOR");
		assertThat(metodo(TurnoController.class, "horarios")).contains("SUPERVISOR").contains("ADMINISTRADOR");
	}

	@Test
	void reactivarInsumoQuedaReservadoASupervisorYAdministrador() throws NoSuchMethodException {
		Method metodo = InsumoController.class.getMethod("reactivar", Integer.class);
		assertThat(metodo.getAnnotation(PreAuthorize.class)).isNull();
		assertThat(anotacion(InsumoController.class))
				.isEqualTo(ADMIN_SUPER)
				.doesNotContain("MESERO")
				.doesNotContain("COCINA")
				.doesNotContain("CAJA");
	}

	@Test
	void noAutorizaMeseroCocinaNiCajaEnCatalogos() {
		assertThat(anotacion(InsumoController.class)).isEqualTo(ADMIN_SUPER);
		assertThat(anotacion(ProveedorController.class)).isEqualTo(ADMIN_SUPER);
		assertThat(anotacion(CompraController.class)).isEqualTo(ADMIN_SUPER);
		assertThat(anotacion(InventarioMovimientoController.class)).isEqualTo(ADMIN_SUPER);
		assertThat(anotacion(ProductoController.class)).isEqualTo(ADMIN_SUPER);
		assertThat(anotacion(RecetaController.class)).isEqualTo(ADMIN_SUPER);
		assertThat(metodo(CartaController.class, "crear")).isEqualTo(ADMIN_SUPER).doesNotContain("MESERO");
		assertThat(metodo(ZonaController.class, "crear")).isEqualTo(ADMIN_SUPER).doesNotContain("MESERO");
		assertThat(metodo(TurnoController.class, "horarios")).isEqualTo(ADMIN_SUPER).doesNotContain("MESERO");
	}

	@Test
	void meseroPuedeConsultarTurnoMesasYCartaVigente() {
		assertThat(metodo(TurnoController.class, "actual"))
				.isEqualTo("hasAnyRole('ADMINISTRADOR','SUPERVISOR','MESERO','COCINA')");
		assertThat(metodo(ZonaController.class, "mesas")).isEqualTo(OPERATIVO);
		assertThat(metodo(ZonaController.class, "listar")).isEqualTo(OPERATIVO);
		assertThat(metodo(CartaController.class, "vigente")).isEqualTo(OPERATIVO);
		assertThat(anotacion(PedidoController.class)).isEqualTo(OPERATIVO);
	}

	@Test
	void meseroYCocinaNoAdministranHorariosZonasNiCartas() {
		assertThat(metodo(TurnoController.class, "actualizarHorario")).isEqualTo(ADMIN_SUPER);
		assertThat(metodo(TurnoController.class, "personalActual")).isEqualTo(ADMIN_SUPER);
		assertThat(metodo(TurnoController.class, "iniciar")).isEqualTo(ADMIN_SUPER);
		assertThat(metodo(TurnoController.class, "cerrar")).isEqualTo(ADMIN_SUPER);
		assertThat(metodo(ZonaController.class, "actualizar")).isEqualTo(ADMIN_SUPER);
		assertThat(metodo(CartaController.class, "actualizar")).isEqualTo(ADMIN_SUPER);
		assertThat(metodo(CartaController.class, "marcarVigente")).isEqualTo(ADMIN_SUPER);
	}

	private static String anotacion(Class<?> tipo) {
		return tipo.getAnnotation(PreAuthorize.class).value();
	}

	private static String metodo(Class<?> tipo, String nombre) {
		for (Method metodo : tipo.getDeclaredMethods()) {
			if (metodo.getName().equals(nombre) && metodo.getAnnotation(PreAuthorize.class) != null) {
				return metodo.getAnnotation(PreAuthorize.class).value();
			}
		}
		throw new IllegalStateException("No hay @PreAuthorize en " + tipo.getSimpleName() + "." + nombre);
	}
}
