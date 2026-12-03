package com.laramadita.backend.caja;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.laramadita.backend.caja.api.*;
import com.laramadita.backend.caja.service.CajaService;
import com.laramadita.backend.cocina.service.CocinaService;
import com.laramadita.backend.empleados.model.*;
import com.laramadita.backend.pedidos.api.dto.*;
import com.laramadita.backend.pedidos.model.*;
import com.laramadita.backend.pedidos.service.PedidoService;
import com.laramadita.backend.productos.model.*;
import com.laramadita.backend.shared.error.*;
import com.laramadita.backend.turnos.model.*;
import com.laramadita.backend.turnos.repository.TurnoRepository;
import com.laramadita.backend.turnos.service.TurnoService;
import com.laramadita.backend.usuarios.model.*;
import com.laramadita.backend.unidadesnegocio.model.UnidadNegocio;
import com.laramadita.backend.zonas.model.*;
import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.json.JsonMapper;

/** Flujo real M06→M10 en SQL Server. Los datos de cada escenario se revierten. */
@SpringBootTest
@Transactional
class CajaSqlServerTest {
    @Autowired CajaService caja;
    @Autowired PedidoService pedidos;
    @Autowired CocinaService cocina;
    @Autowired TurnoService funciones;
    @Autowired TurnoRepository turnos;
    @Autowired EntityManager em;
    @Autowired JdbcTemplate sql;
    @Autowired WebApplicationContext contexto;
    @Autowired JsonMapper json;
    @Autowired com.laramadita.backend.reportes.service.AnaliticaService analitica;
    Usuario mesero, chef, cajero, otro, admin;
    Producto lomo, aji;
    Turno turno;
    Integer atencionId, mesaId, sesionId;

    @BeforeEach void preparar() {
        mesero = usuario(RolNombre.MESERO); chef = usuario(RolNombre.COCINA); cajero = usuario(RolNombre.CAJA);
        otro = usuario(RolNombre.CAJA); admin = usuario(RolNombre.ADMINISTRADOR);
        // Turno aislado en la unidad sin turno abierto; toda la prueba se revierte.
        UnidadNegocio unidad = em.createQuery("""
                select u from UnidadNegocio u where not exists (
                    select t.id from Turno t where t.unidad = u and t.estado in ('ABIERTO', 'EN_CIERRE'))
                """, UnidadNegocio.class).setMaxResults(1).getResultStream().findFirst()
                .orElseThrow(() -> new IllegalStateException("Se requiere una unidad sin turno abierto para las pruebas de Caja"));
        turno = new Turno(unidad, admin);
        em.persist(turno);
        AmbitoCarta ambito = AmbitoCarta.desde(turno.getUnidad().getNombre().name()).orElseThrow();
        em.createQuery("select c from Carta c where c.ambito = :a and c.vigente = true", Carta.class).setParameter("a", ambito).getResultList().forEach(Carta::quitarVigente);
        em.flush();
        lomo = new Producto("Lomo Caja SQL", CategoriaProducto.PLATO_EJECUTIVO, AmbitoProducto.AMBOS, new BigDecimal("26.00"));
        aji = new Producto("Ají Caja SQL", CategoriaProducto.PLATO_EJECUTIVO, AmbitoProducto.AMBOS, new BigDecimal("22.00"));
        em.persist(lomo); em.persist(aji);
        Carta carta = new Carta("Prueba caja " + UUID.randomUUID(), ambito);
        carta.agregarDetalle(new CartaDetalle(lomo, SeccionCarta.MENU_EJECUTIVO, new BigDecimal("26.00"), EstadoProductoCarta.DISPONIBLE));
        carta.agregarDetalle(new CartaDetalle(aji, SeccionCarta.MENU_EJECUTIVO, new BigDecimal("22.00"), EstadoProductoCarta.DISPONIBLE));
        carta.marcarVigente(); em.persist(carta);
        Zona zona = new Zona("Caja SQL " + UUID.randomUUID(), 1, 1); zona.sincronizarMesas(1); em.persist(zona);
        mesaId = zona.getMesas().getFirst().getId();
        atencionId = pedidos.crearAtencion(new AtencionRequest("MESA", mesaId, null, 2), mesero.getUsername()).atencionId();
        sesionId = caja.abrir(new CajaRequest.Apertura(20000L), cajero.getUsername()).id();
    }

    @Test void soloLlegaACobrosAlConfirmarPedidoTerminado() {
        var pedido = enviar();
        assertThat(cuentasCobrables()).doesNotContain(atencionId);
        cocina.iniciar(atencionId, chef.getUsername(), null);
        for (var d : pedido.detalles()) cocina.preparar(atencionId, d.id(), chef.getUsername());
        recargar();
        assertThat(cuentasCobrables()).doesNotContain(atencionId);
        cocina.preparar(atencionId, null, chef.getUsername()); recargar();
        assertThat(cuentasCobrables()).contains(atencionId);
        assertThat(em.find(Mesa.class, mesaId).getEstado()).isEqualTo(EstadoMesa.PENDIENTE_PAGO);
    }
    @Test void precuentaNoRegistraPagosYSeRecuperaDesdeSql() {
        listo();
        long antes = cantidad("pagos");
        var p = caja.precuenta(atencionId, cajero.getUsername());
        recargar();
        assertThat(caja.precuenta(atencionId, cajero.getUsername()).saldo()).isEqualTo(7400);
        assertThat(p.total()).isEqualTo(7400);
        assertThat(p.cuenta().productos()).hasSize(2);
        assertThat(cantidad("pagos")).isEqualTo(antes);
        assertThat(em.find(Atencion.class, atencionId).estaAbierta()).isTrue();
    }
    @Test void cobroMixtoPersistePagoDetalleBoletaYCierraLaMesa() {
        listo();
        var r = new CajaRequest.Cobrar(UUID.randomUUID(), 7400L, List.of(
                new CajaRequest.Parte("Efectivo", 3000L, ""), new CajaRequest.Parte("Yape", 4400L, "op-prueba")), 5000L, null, "Cliente de prueba", "00000001");
        var b = caja.cobrar(atencionId, r, cajero.getUsername()); recargar();
        assertThat(b.total()).isEqualTo(7400);
        assertThat(b.pagos().getFirst().vuelto()).isEqualTo(2000);
        assertThat(b.baseImponible() + b.impuesto()).isEqualTo(b.total());
        assertThat(sql.queryForObject("select sum(monto) from pagos where atencion_id=?", BigDecimal.class, atencionId)).isEqualByComparingTo("74.00");
        assertThat(sql.queryForObject("select sum(d.monto_aplicado) from pago_detalle d join pagos p on p.pago_id=d.pago_id where p.atencion_id=?", BigDecimal.class, atencionId)).isEqualByComparingTo("74.00");
        assertThat(em.find(Atencion.class, atencionId).getEstado()).isEqualTo(EstadoAtencion.CERRADA);
        assertThat(em.find(Mesa.class, mesaId).getEstado()).isEqualTo(EstadoMesa.DISPONIBLE);
        assertThat(cocina.listar(chef.getUsername()).pedidos()).noneMatch(t -> t.id().equals(atencionId));
        assertThat(caja.listar(cajero.getUsername()).boletas()).anySatisfy(guardada -> assertThat(guardada).isEqualTo(b));
    }
    @Test void pagoPorUnaUnidadYSaldoFinalNoFacturanDosVeces() {
        listo();
        String id = caja.precuenta(atencionId, cajero.getUsername()).cuenta().productos().getFirst().id();
        var primera = caja.cobrar(atencionId, new CajaRequest.Cobrar(UUID.randomUUID(), 2600L,
                List.of(new CajaRequest.Parte("Efectivo", 2600L, "")), 2600L,
                List.of(new CajaRequest.Seleccion(id,1)), "Uno", ""), cajero.getUsername()); recargar();
        assertThat(primera.cuenta().productos()).hasSize(1);
        assertThat(primera.cuenta().productos().getFirst().cantidad()).isEqualTo(1);
        assertThat(em.find(Mesa.class, mesaId).getEstado()).isEqualTo(EstadoMesa.PENDIENTE_PAGO);
        assertThat(caja.precuenta(atencionId,cajero.getUsername()).saldo()).isEqualTo(4800);
        var finalizada = caja.cobrar(atencionId, efectivo(4800), cajero.getUsername()); recargar();
        assertThat(finalizada.total()).isEqualTo(4800);
        assertThat(primera.total()+finalizada.total()).isEqualTo(7400);
        assertThat(finalizada.cuenta().productos().getFirst().cantidad()).isEqualTo(1);
        assertThat(em.find(Mesa.class, mesaId).getEstado()).isEqualTo(EstadoMesa.DISPONIBLE);
    }
    @Test void reintentoDevuelveLaMismaBoletaInclusoDespuesDeCerrarCaja() {
        listo(); var request = efectivo(7400);
        var primera = caja.cobrar(atencionId,request,cajero.getUsername()); recargar();
        caja.cerrar(sesionId,new CajaRequest.Cierre(27400L,""),cajero.getUsername()); recargar();
        assertThat(caja.cobrar(atencionId,request,cajero.getUsername())).isEqualTo(primera);
        assertThat(sql.queryForObject("select count(*) from caja_cobros where atencion_id=?",Integer.class,atencionId)).isEqualTo(1);
    }
    @Test void pedidoTerminadoBloqueaLaAnulacionDeBebidasAntesYDespuesDeCobrar() {
        Producto gaseosa = new Producto("Gaseosa prueba " + UUID.randomUUID(), CategoriaProducto.BEBIDA, AmbitoProducto.AMBOS, new BigDecimal("5.00"));
        Producto limonada = new Producto("Limonada prueba " + UUID.randomUUID(), CategoriaProducto.BEBIDA, AmbitoProducto.AMBOS, new BigDecimal("8.00"));
        em.persist(gaseosa); em.persist(limonada);
        Carta carta = em.createQuery("select c from Carta c where c.ambito = :a and c.vigente = true", Carta.class)
                .setParameter("a", AmbitoCarta.desde(turno.getUnidad().getNombre().name()).orElseThrow()).getSingleResult();
        carta.agregarDetalle(new CartaDetalle(gaseosa, SeccionCarta.BEBIDA, new BigDecimal("5.00"), EstadoProductoCarta.DISPONIBLE));
        carta.agregarDetalle(new CartaDetalle(limonada, SeccionCarta.BEBIDA, new BigDecimal("8.00"), EstadoProductoCarta.DISPONIBLE));
        var pedido = pedidos.crearPedido(atencionId, new PedidoRequest(true, List.of(
                new LineaPedidoRequest(lomo.getId(), 1, null, 1, null),
                new LineaPedidoRequest(gaseosa.getId(), 1, null, 1, null),
                new LineaPedidoRequest(limonada.getId(), 1, null, 1, null))), mesero.getUsername());
        cocina.iniciar(atencionId, chef.getUsername(), null); cocina.preparar(atencionId, null, chef.getUsername()); recargar();
        Integer gaseosaId = pedido.detalles().stream().filter(d -> d.productoId().equals(gaseosa.getId())).findFirst().orElseThrow().id();
        Integer limonadaId = pedido.detalles().stream().filter(d -> d.productoId().equals(limonada.getId())).findFirst().orElseThrow().id();
        Integer platoId = pedido.detalles().stream().filter(d -> d.productoId().equals(lomo.getId())).findFirst().orElseThrow().id();
        assertThatThrownBy(() -> pedidos.cancelarLinea(pedido.id(), limonadaId, "Cambio tardío", mesero.getUsername()))
                .isInstanceOf(ConflictoException.class).hasMessageContaining("no se puede anular");
        var primera = caja.cobrar(atencionId, new CajaRequest.Cobrar(UUID.randomUUID(), 500L,
                List.of(new CajaRequest.Parte("Efectivo", 500L, "")), 500L,
                List.of(new CajaRequest.Seleccion(gaseosaId.toString(), 1)), "", ""), cajero.getUsername()); recargar();
        assertThatThrownBy(() -> pedidos.cancelarLinea(pedido.id(), gaseosaId, "Cambio", mesero.getUsername()))
                .isInstanceOf(ConflictoException.class).hasMessageContaining("no se puede anular");
        caja.cobrar(atencionId, new CajaRequest.Cobrar(UUID.randomUUID(), 2600L,
                List.of(new CajaRequest.Parte("Efectivo", 2600L, "")), 2600L,
                List.of(new CajaRequest.Seleccion(platoId.toString(), 1)), "", ""), cajero.getUsername()); recargar();
        caja.cobrar(atencionId, efectivo(800), cajero.getUsername()); recargar();
        assertThat(em.find(Atencion.class, atencionId).getEstado()).isEqualTo(EstadoAtencion.CERRADA);
        assertThat(em.find(Mesa.class, mesaId).getEstado()).isEqualTo(EstadoMesa.DISPONIBLE);
        assertThat(em.find(PedidoDetalle.class, gaseosaId).getEstadoItem()).isEqualTo(EstadoItemPedido.ACTIVO);
        assertThat(caja.listar(cajero.getUsername()).boletas()).contains(primera);
        assertThat(sql.queryForObject("select count(*) from pagos where atencion_id=?", Integer.class, atencionId)).isEqualTo(3);
    }

    @Test void noPermiteReusarLaClaveConOtrosDatosNiCobrarOtraVezConOtraClave() {
        listo(); var request = efectivo(7400); caja.cobrar(atencionId,request,cajero.getUsername());
        var cambiado = new CajaRequest.Cobrar(request.claveOperacion(),7400L,request.partes(),8000L,null,""," ");
        assertThatThrownBy(()->caja.cobrar(atencionId,cambiado,cajero.getUsername())).isInstanceOf(ConflictoException.class);
        assertThatThrownBy(()->caja.cobrar(atencionId,efectivo(7400),otro.getUsername())).isInstanceOf(ConflictoException.class);
    }
    @Test void rechazaCobroAntesDeCocinaYNoCobraBorradores() {
        enviar();
        assertThatThrownBy(()->caja.precuenta(atencionId,cajero.getUsername())).isInstanceOf(ConflictoException.class);
        cocina.iniciar(atencionId,chef.getUsername(),null); cocina.preparar(atencionId,null,chef.getUsername());
        pedidos.crearPedido(atencionId,new PedidoRequest(false,List.of(new LineaPedidoRequest(aji.getId(),1,null,1,null))),mesero.getUsername());
        assertThatThrownBy(()->caja.cobrar(atencionId,efectivo(7400),cajero.getUsername())).isInstanceOf(ConflictoException.class);
    }
    @Test void unAdicionalVuelveAEsperarHastaTerminarlo() {
        listo(); pedidos.crearPedido(atencionId,new PedidoRequest(true,List.of(new LineaPedidoRequest(aji.getId(),1,null,1,null))),mesero.getUsername());
        assertThat(cuentasCobrables()).doesNotContain(atencionId);
        assertThatThrownBy(()->caja.cobrar(atencionId,efectivo(7400),cajero.getUsername())).isInstanceOf(ConflictoException.class);
    }
    @Test void arqueoConservaMotivoResponsableFechaYResumenCerrado() {
        caja.mover(sesionId,new CajaRequest.Movimiento("Ingreso",5000L,"Reposición de sencillo"),cajero.getUsername());
        caja.mover(sesionId,new CajaRequest.Movimiento("Egreso",1000L,"Retiro solicitado"),cajero.getUsername()); recargar();
        long antes=System.currentTimeMillis()-2000;
        var cierre=caja.cerrar(sesionId,new CajaRequest.Cierre(23900L,"Faltante de S/ 1.00 informado"),cajero.getUsername()); recargar();
        assertThat(cierre.esperado()).isEqualTo(24000);
        assertThat(cierre.contado()).isEqualTo(23900);
        assertThat(cierre.cierre()).isGreaterThan(antes);
        assertThat(cierre.observacion()).contains("Faltante");
        assertThat(cierre.cerradaPor()).isEqualTo("Caja SQL");
        assertThat(caja.listar(cajero.getUsername()).cierres()).contains(cierre);
        caja.abrir(new CajaRequest.Apertura(10000L),cajero.getUsername()); recargar();
        assertThat(caja.listar(cajero.getUsername()).cierres()).contains(cierre);
        assertThat(sql.queryForObject("select count(*) from caja_movimientos where caja_sesion_id=?",Integer.class,sesionId)).isEqualTo(2);
    }
    @Test void rechazaDiferenciaSinMotivoYSesionesAjenas() {
        assertThatThrownBy(()->caja.cerrar(sesionId,new CajaRequest.Cierre(0L,""),cajero.getUsername())).isInstanceOf(ReglaNegocioException.class);
        assertThatThrownBy(()->caja.cerrar(sesionId,new CajaRequest.Cierre(20000L,""),otro.getUsername())).isInstanceOf(OperacionNoAutorizadaException.class);
    }
    @Test void noPermiteDosAperturasNiEgresosSinEfectivoYCierreBloqueaOperaciones() {
        assertThatThrownBy(()->caja.abrir(new CajaRequest.Apertura(0L),cajero.getUsername())).isInstanceOf(ConflictoException.class);
        assertThatThrownBy(()->caja.mover(sesionId,new CajaRequest.Movimiento("Egreso",20001L,"Retiro"),cajero.getUsername())).isInstanceOf(ReglaNegocioException.class);
        caja.cerrar(sesionId,new CajaRequest.Cierre(20000L,""),cajero.getUsername());
        assertThatThrownBy(()->caja.mover(sesionId,new CajaRequest.Movimiento("Ingreso",100L,"Prueba"),cajero.getUsername())).isInstanceOf(ConflictoException.class);
    }
    @Test void boletaNoCambiaSiSeRenombraElProducto() {
        listo(); var b=caja.cobrar(atencionId,efectivo(7400),cajero.getUsername()); recargar();
        sql.update("update productos set nombre=N'Nombre posterior' where producto_id=?",lomo.getId()); em.clear();
        assertThat(caja.listar(cajero.getUsername()).boletas()).contains(b);
    }
    @Test void unMeseroNoPuedeAccederACajaSinFuncionTemporal() throws Exception {
        MockMvc mvc=mvc();
        mvc.perform(get("/api/v1/caja").with(user(mesero.getUsername()).roles("MESERO"))).andExpect(status().isForbidden());
        TurnoAsistencia fila=new TurnoAsistencia(turno,mesero); fila.asignarFuncion(RolNombre.CAJA); em.persist(fila); recargar();
        mvc.perform(get("/api/v1/caja").with(user(mesero.getUsername()).roles("MESERO"))).andExpect(status().isOk());
    }
    @Test void apiValidaDniEImportesAntesDeRegistrarElCobro() throws Exception {
        listo();
        var invalido = new CajaRequest.Cobrar(UUID.randomUUID(),7400L,efectivo(7400).partes(),7400L,null,"Cliente","123");
        mvc().perform(post("/api/v1/caja/cuentas/{id}/cobros",atencionId).with(user(cajero.getUsername()).roles("CAJA"))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(invalido))).andExpect(status().isBadRequest());
        assertThat(cantidad("pagos")).isZero();
    }
    @Test void turnoNoSeCierraConCajaAbierta() {
        assertThatThrownBy(()->funciones.cerrar(turno.getId(),admin.getUsername())).isInstanceOf(ReglaNegocioException.class).hasMessageContaining("cajas abiertas");
    }
    @Test void analiticaDistingueParcialesDeCuentasPagadasSinDuplicarMedios() {
        listo();
        var dia=java.time.LocalDate.now(java.time.ZoneId.of("America/Lima"));
        String unidad=turno.getUnidad().getNombre().name().toLowerCase(java.util.Locale.ROOT);
        String producto=caja.precuenta(atencionId,cajero.getUsername()).cuenta().productos().getFirst().id();
        caja.cobrar(atencionId,new CajaRequest.Cobrar(UUID.randomUUID(),2600L,
                List.of(new CajaRequest.Parte("Efectivo",2600L,"")),2600L,
                List.of(new CajaRequest.Seleccion(producto,1)),"",""),cajero.getUsername()); recargar();
        var parcial=analitica.consultar(dia,dia,unidad,null,null);
        assertThat(parcial.ventas()).noneMatch(v->v.id()==atencionId);
        assertThat(parcial.cajas()).filteredOn(c->c.id()==sesionId).singleElement()
                .satisfies(c->{ assertThat(c.cobrado()).isEqualTo(2600); assertThat(c.esperado()).isEqualTo(22600); });
        assertThat(parcial.cuentasPendientes()).isGreaterThanOrEqualTo(1);
        caja.cobrar(atencionId,new CajaRequest.Cobrar(UUID.randomUUID(),4800L,
                List.of(new CajaRequest.Parte("Yape",3000L,"op"),new CajaRequest.Parte("Efectivo",1800L,"")),1800L,null,"",""),cajero.getUsername()); recargar();
        // Las piezas de un menú/ combo y los anulados no constituyen ventas adicionales.
        Integer detalle=sql.queryForObject("select min(d.pedido_detalle_id) from pedido_detalle d join pedidos p on p.pedido_id=d.pedido_id where p.atencion_id=?",Integer.class,atencionId);
        sql.update("insert into pedido_detalle(pedido_id,producto_id,cantidad,precio_unitario,estado_item,padre_id) select pedido_id,?,1,99,'ACTIVO',pedido_detalle_id from pedido_detalle where pedido_detalle_id=?",aji.getId(),detalle);
        sql.update("insert into pedido_detalle(pedido_id,producto_id,cantidad,precio_unitario,estado_item) select pedido_id,?,1,99,'CANCELADO' from pedido_detalle where pedido_detalle_id=?",aji.getId(),detalle);
        var pagada=analitica.consultar(dia,dia,unidad,dia.minusWeeks(1),dia.minusWeeks(1));
        assertThat(pagada.ventas()).filteredOn(v->v.id()==atencionId).singleElement().satisfies(v->{
            assertThat(v.total()).isEqualTo(7400);
            assertThat(v.lineas()).hasSize(2);
            assertThat(v.lineas().stream().mapToLong(l->l.importe()).sum()).isEqualTo(7400);
            assertThat(v.pagos().stream().mapToLong(p->p.importe()).sum()).isEqualTo(7400);
        });
        assertThat(pagada.cajas()).filteredOn(c->c.id()==sesionId).singleElement()
                .satisfies(c->assertThat(c.esperado()).isEqualTo(24400));
        var otra=analitica.consultar(dia,dia,unidad.equals("restaurante")?"polleria":"restaurante",null,null);
        assertThat(otra.ventas()).noneMatch(v->v.id()==atencionId);
        assertThat(otra.cajas()).noneMatch(c->c.id()==sesionId);
    }
    @Test void analiticaRespetaDiaLimaYCierresConDiferencia() {
        listo(); caja.cobrar(atencionId,efectivo(7400),cajero.getUsername());
        caja.mover(sesionId,new CajaRequest.Movimiento("Ingreso",1000L,"Sencillo"),cajero.getUsername());
        caja.cerrar(sesionId,new CajaRequest.Cierre(28300L,"Falta S/1"),cajero.getUsername()); recargar();
        // 04:59 UTC todavía pertenece al día anterior en Lima.
        sql.update("update atenciones set fecha_inicio='2026-01-01T19:00:00',fecha_fin='2026-01-02T04:59:00' where atencion_id=?",atencionId);
        sql.update("update caja_sesiones set fecha_apertura='2026-01-01T20:00:00',fecha_cierre='2026-01-02T04:59:00' where caja_sesion_id=?",sesionId);
        var enero=java.time.LocalDate.of(2026,1,1);
        var d=analitica.consultar(enero,enero,"consolidado",null,null);
        assertThat(d.ventas()).anySatisfy(v->{ if(v.id()==atencionId) { assertThat(v.fecha()).isEqualTo("2026-01-01"); assertThat(v.hora()).isEqualTo("23:59"); } });
        assertThat(d.ventas()).filteredOn(v->v.id()==atencionId).hasSize(1);
        assertThat(d.cajas()).filteredOn(c->c.id()==sesionId).singleElement().satisfies(c->{
            assertThat(c.diferencia()).isEqualTo(-100); assertThat(c.esperado()).isEqualTo(28400);
            assertThat(c.observacion()).isEqualTo("Falta S/1"); assertThat(c.movimientos()).hasSize(1);
        });
        assertThat(analitica.consultar(enero.plusDays(1),enero.plusDays(1),"consolidado",null,null).ventas()).noneMatch(v->v.id()==atencionId);
        sql.update("update atenciones set fecha_fin='2026-01-02T05:00:00' where atencion_id=?",atencionId);
        assertThat(analitica.consultar(enero,enero,"consolidado",null,null).ventas()).noneMatch(v->v.id()==atencionId);
    }
    @Test void analiticaConservaIntervaloDeMesaSinConfundirEstadoOcupada() {
        listo();
        var dia=java.time.LocalDate.now(java.time.ZoneId.of("America/Lima"));
        var abierta=analitica.consultar(dia,dia,"consolidado",null,null);
        assertThat(abierta.ocupaciones()).filteredOn(o->o.mesa()==mesaId).singleElement().satisfies(o->assertThat(o.fin()).isNull());
        caja.cobrar(atencionId,efectivo(7400),cajero.getUsername()); recargar();
        assertThat(analitica.consultar(dia,dia,"consolidado",null,null).ocupaciones())
                .filteredOn(o->o.mesa()==mesaId).singleElement().satisfies(o->assertThat(o.fin()).isNotNull());
    }
    @Test void analiticaValidaFechasYPermisosEnBackend() throws Exception {
        var mvc=mvc(); String url="/api/v1/admin/analitica?desde=2026-01-01&hasta=2026-01-01";
        mvc.perform(get(url)).andExpect(status().isUnauthorized());
        for(String rol:List.of("SUPERVISOR","MESERO","COCINA","CAJA"))
            mvc.perform(get(url).with(user("consulta").roles(rol))).andExpect(status().isForbidden());
        mvc.perform(get(url).with(user(admin.getUsername()).roles("ADMINISTRADOR"))).andExpect(status().isOk());
        mvc.perform(get(url+"&unidad=otra").with(user(admin.getUsername()).roles("ADMINISTRADOR"))).andExpect(status().isUnprocessableEntity());
        mvc.perform(get("/api/v1/admin/analitica?desde=2026-02-01&hasta=2026-01-01").with(user(admin.getUsername()).roles("ADMINISTRADOR"))).andExpect(status().isUnprocessableEntity());
        mvc.perform(get("/api/v1/admin/analitica?desde=2024-01-01&hasta=2026-01-01").with(user(admin.getUsername()).roles("ADMINISTRADOR"))).andExpect(status().isUnprocessableEntity());
    }
    @Test void analiticaNoInventaVentasNiSesionesEnUnRangoVacio() {
        var dia=java.time.LocalDate.of(1901,1,1);
        var d=analitica.consultar(dia,dia,"consolidado",null,null);
        assertThat(d.ventas()).isEmpty(); assertThat(d.anteriores()).isEmpty(); assertThat(d.cajas()).isEmpty();
        assertThat(d.recaudado()).isZero();
        assertThat(d.metodos()).allSatisfy(m->assertThat(m.valor()).isZero());
    }
    private PedidoResponse enviar() {
        return pedidos.crearPedido(atencionId,new PedidoRequest(true,List.of(new LineaPedidoRequest(lomo.getId(),2,"Sin cebolla",1,null),new LineaPedidoRequest(aji.getId(),1,null,2,null))),mesero.getUsername());
    }
    private void listo() { enviar(); cocina.iniciar(atencionId,chef.getUsername(),null); cocina.preparar(atencionId,null,chef.getUsername()); recargar(); }
    private List<Integer> cuentasCobrables() { return caja.listar(cajero.getUsername()).cuentas().stream().filter(CajaResponse.Cuenta::cobrable).map(CajaResponse.Cuenta::id).toList(); }
    private CajaRequest.Cobrar efectivo(long monto) { return new CajaRequest.Cobrar(UUID.randomUUID(),monto,List.of(new CajaRequest.Parte("Efectivo",monto,"")),monto,null,"",""); }
    private long cantidad(String tabla) { return sql.queryForObject("select count(*) from " + tabla + " where atencion_id=?",Long.class,atencionId); }
    private void recargar() { em.flush(); em.clear(); }
    private MockMvc mvc() { return MockMvcBuilders.webAppContextSetup(contexto).apply(springSecurity()).build(); }
    private Usuario usuario(RolNombre nombre) {
        Rol rol=em.createQuery("select r from Rol r where r.nombre=:n",Rol.class).setParameter("n",nombre).getSingleResult();
        Cargo cargo=em.createQuery("select c from Cargo c",Cargo.class).setMaxResults(1).getSingleResult();
        Empleado empleado=new Empleado("Caja","SQL",null,null,null,cargo); em.persist(empleado);
        Usuario u=new Usuario("test.caja."+UUID.randomUUID(),"hash-ficticio-test",empleado,rol); em.persist(u); return u;
    }
}
