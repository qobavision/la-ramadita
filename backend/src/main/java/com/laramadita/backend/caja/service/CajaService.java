package com.laramadita.backend.caja.service;

import com.laramadita.backend.caja.api.CajaRequest;
import com.laramadita.backend.caja.api.CajaResponse;
import com.laramadita.backend.caja.model.*;
import com.laramadita.backend.caja.repository.*;
import com.laramadita.backend.pedidos.model.*;
import com.laramadita.backend.pedidos.repository.*;
import com.laramadita.backend.pedidos.tiemporeal.PedidosActualizados;
import com.laramadita.backend.shared.error.*;
import com.laramadita.backend.turnos.model.*;
import com.laramadita.backend.turnos.repository.TurnoRepository;
import com.laramadita.backend.turnos.service.TurnoService;
import com.laramadita.backend.usuarios.model.*;
import com.laramadita.backend.usuarios.repository.UsuarioRepository;
import jakarta.persistence.*;
import java.math.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@Service
@Transactional
public class CajaService {
    private static final List<EstadoTurno> EN_CURSO = List.of(EstadoTurno.ABIERTO, EstadoTurno.EN_CIERRE);
    private final CajaSesionRepository sesiones;
    private final CajaCobroRepository cobros;
    private final CajaPagoRepository pagos;
    private final CajaPagoDetalleRepository aplicaciones;
    private final CajaMovimientoRepository movimientos;
    private final CajaComprobanteRepository comprobantes;
    private final MetodoPagoCajaRepository metodos;
    private final AtencionRepository atenciones;
    private final PedidoRepository pedidos;
    private final TurnoRepository turnos;
    private final UsuarioRepository usuarios;
    private final TurnoService funciones;
    private final EntityManager em;
    private final JdbcTemplate sql;
    private final JsonMapper json;
    private final ApplicationEventPublisher eventos;
    private final int tasa;

    public CajaService(CajaSesionRepository sesiones, CajaCobroRepository cobros, CajaPagoRepository pagos,
            CajaPagoDetalleRepository aplicaciones, CajaMovimientoRepository movimientos, CajaComprobanteRepository comprobantes,
            MetodoPagoCajaRepository metodos, AtencionRepository atenciones, PedidoRepository pedidos, TurnoRepository turnos,
            UsuarioRepository usuarios, TurnoService funciones, EntityManager em, JdbcTemplate sql, JsonMapper json,
            ApplicationEventPublisher eventos, @Value("${app.caja.boleta-simulada.impuesto-puntos-basicos:1800}") int tasa) {
        this.sesiones = sesiones; this.cobros = cobros; this.pagos = pagos; this.aplicaciones = aplicaciones;
        this.movimientos = movimientos; this.comprobantes = comprobantes; this.metodos = metodos; this.atenciones = atenciones;
        this.pedidos = pedidos; this.turnos = turnos; this.usuarios = usuarios; this.funciones = funciones; this.em = em;
        this.sql = sql; this.json = json; this.eventos = eventos; this.tasa = tasa;
        if (tasa < 0 || tasa > 10000) throw new IllegalArgumentException("La tasa de la boleta simulada no es válida");
    }

    @Transactional(readOnly = true)
    public CajaResponse.Estado listar(String username) {
        Usuario usuario = exigirCaja(username);
        var propias = sesiones.findByUsuario_IdOrderByAperturaDesc(usuario.getId());
        CajaSesion sesion = propias.stream().filter(CajaSesion::abierta).findFirst().orElse(propias.isEmpty() ? null : propias.getFirst());
        Turno actual = turnos.findFirstByEstadoInOrderByFechaAperturaDesc(EN_CURSO).orElse(null);
        if (sesion != null && !sesion.abierta() && actual != null && !Objects.equals(sesion.getTurno().getId(), actual.getId())) sesion = null;
        Turno contexto = actual != null ? actual : sesion == null ? null : sesion.getTurno();
        if (contexto == null) return new CajaResponse.Estado(List.of(), List.of(), List.of(), List.of(),
                new CajaResponse.Sesion("—", 0, false, null, 0, null, null, null, null, null), List.of(), false);
        var registros = cobros.findByAtencion_Turno_IdOrderByFechaAsc(contexto.getId());
        Set<Integer> conCobros = registros.stream().map(c -> c.getAtencion().getId()).collect(Collectors.toSet());
        var cuentas = atenciones.findByTurnoAndEstadoInOrderByFechaInicioDesc(contexto,
                List.of(EstadoAtencion.ABIERTA, EstadoAtencion.PENDIENTE_PAGO, EstadoAtencion.CERRADA)).stream()
                .filter(a -> a.getEstado() == EstadoAtencion.PENDIENTE_PAGO || conCobros.contains(a.getId()))
                .map(this::cuenta).toList();
        var boletas = comprobantes.findByAtencion_Turno_IdOrderByFechaAsc(contexto.getId()).stream()
                .filter(c -> c.getContenido() != null).map(this::leerBoleta).toList();
        var cambios = sesion == null ? List.<CajaResponse.Movimiento>of() : movimientos.findBySesion_IdOrderByFechaAsc(sesion.getId()).stream().map(this::movimiento).toList();
        return new CajaResponse.Estado(cuentas, registros.stream().map(this::cobro).toList(), boletas, cambios,
                sesion == null ? new CajaResponse.Sesion(unidad(contexto), 0, false, null, 0, null, null, null, null, null) : sesion(sesion),
                propias.stream().filter(s -> !s.abierta()).map(this::sesion).toList(), actual != null);
    }

    public CajaResponse.Sesion abrir(CajaRequest.Apertura request, String username) {
        Usuario usuario = bloquearUsuario(username);
        if (sesiones.findFirstByUsuario_IdAndEstadoOrderByAperturaDesc(usuario.getId(), "ABIERTA").isPresent())
            throw new ConflictoException("Ya tienes una caja abierta");
        Turno turno = turnoActual();
        CajaSesion nueva = sesiones.saveAndFlush(new CajaSesion(turno, usuario, dinero(request.fondo())));
        eventos.publishEvent(new PedidosActualizados());
        return sesion(nueva);
    }

    public CajaResponse.Sesion cerrar(Integer sesionId, CajaRequest.Cierre request, String username) {
        Usuario usuario = bloquearUsuario(username);
        CajaSesion sesion = sesionAbierta(sesionId, usuario);
        long esperado = esperado(sesion);
        if (request.contado() != esperado && texto(request.observacion()).isEmpty())
            throw new ReglaNegocioException("Registra una observación para la diferencia de caja");
        sesion.cerrar(usuario, dinero(esperado), dinero(request.contado()), texto(request.observacion()));
        eventos.publishEvent(new PedidosActualizados());
        return sesion(sesion);
    }

    public void mover(Integer sesionId, CajaRequest.Movimiento request, String username) {
        Usuario usuario = bloquearUsuario(username);
        CajaSesion sesion = sesionAbierta(sesionId, usuario);
        if ("Egreso".equals(request.tipo()) && request.importe() > esperado(sesion))
            throw new ReglaNegocioException("La salida supera el efectivo disponible");
        movimientos.save(new CajaMovimiento(sesion, usuario, "Ingreso".equals(request.tipo()) ? "INGRESO" : "EGRESO",
                dinero(request.importe()), texto(request.motivo())));
        eventos.publishEvent(new PedidosActualizados());
    }

    @Transactional(readOnly = true)
    public CajaResponse.Precuenta precuenta(Integer atencionId, String username) {
        exigirCaja(username);
        Atencion atencion = atenciones.findWithMesaById(atencionId).orElseThrow(() -> new RecursoNoEncontradoException("No se encontró la cuenta"));
        exigirCobrable(atencion);
        var cuenta = cuenta(atencion);
        long total = total(cuenta);
        long pagado = centimos(pagos.pagado(atencionId));
        return new CajaResponse.Precuenta(cuenta, unidad(atencion.getTurno()), System.currentTimeMillis(), total, pagado, total - pagado);
    }

    public CajaResponse.Boleta cobrar(Integer atencionId, CajaRequest.Cobrar request, String username) {
        Usuario usuario = bloquearUsuario(username);
        String huella = huella(atencionId, request);
        var anterior = cobros.findByClave(request.claveOperacion().toString());
        if (anterior.isPresent()) {
            CajaCobro original = anterior.get();
            if (!Objects.equals(original.getUsuario().getId(), usuario.getId()) || !original.getHuella().equals(huella))
                throw new ConflictoException("La clave de operación ya se usó con otros datos");
            return leerBoleta(comprobantes.findByCobro_Id(original.getId()).orElseThrow());
        }
        CajaSesion sesion = sesiones.findFirstByUsuario_IdAndEstadoOrderByAperturaDesc(usuario.getId(), "ABIERTA")
                .orElseThrow(() -> new ConflictoException("Abre tu caja antes de registrar un cobro"));
        Atencion atencion = atenciones.findLockedById(atencionId).orElseThrow(() -> new RecursoNoEncontradoException("No se encontró la cuenta"));
        exigirCobrable(atencion);
        if (!Objects.equals(atencion.getTurno().getId(), sesion.getTurno().getId()))
            throw new ConflictoException("Cierra tu caja anterior y abre una caja del turno actual");
        // El bloqueo de la atención serializa a cajeros distintos que intenten cobrarla.
        var cuenta = cuenta(atencion);
        long saldo = total(cuenta) - centimos(pagos.pagado(atencionId));
        if (request.importe() <= 0 || request.importe() > saldo) throw new ConflictoException("El importe supera el saldo pendiente; actualiza la cuenta");
        Map<String, Long> abonado = pagadoPorProducto(atencionId);
        var lineas = lineas(atencion).stream().collect(Collectors.toMap(d -> d.getId().toString(), d -> d));
        List<CajaResponse.Producto> seleccionados = new ArrayList<>();
        if (request.productos() == null) {
            for (var p : cuenta.productos()) {
                long resto = p.precio() * p.cantidad() - abonado.getOrDefault(p.id(), 0L);
                if (p.precio() > 0 && resto > 0) seleccionados.add(new CajaResponse.Producto(p.id(), p.nombre(), Math.toIntExact(resto / p.precio()), p.precio()));
            }
        } else {
            Set<String> elegidos = new HashSet<>();
            for (var s : request.productos()) {
                var p = cuenta.productos().stream().filter(l -> l.id().equals(s.productoId())).findFirst()
                        .orElseThrow(() -> new ReglaNegocioException("El producto no pertenece a la cuenta"));
                long disponible = p.precio() * p.cantidad() - abonado.getOrDefault(p.id(), 0L);
                if (!elegidos.add(p.id()) || s.cantidad() < 1 || p.precio() <= 0 || s.cantidad() > disponible / p.precio())
                    throw new ConflictoException("Revisa las cantidades: algún producto ya se pagó");
                seleccionados.add(new CajaResponse.Producto(p.id(), p.nombre(), s.cantidad(), p.precio()));
            }
        }
        long objetivo = seleccionados.stream().mapToLong(p -> p.precio() * p.cantidad()).sum();
        if (objetivo != request.importe() || objetivo == 0)
            throw new ReglaNegocioException("Cobra el saldo completo o selecciona las cantidades de productos");
        long suma = request.partes().stream().mapToLong(CajaRequest.Parte::importe).sum();
        if (suma != objetivo) throw new ReglaNegocioException("La suma de los métodos debe coincidir con el cobro");
        long efectivo = request.partes().stream().filter(p -> "Efectivo".equals(p.metodo())).mapToLong(CajaRequest.Parte::importe).sum();
        if (request.recibido() < efectivo) throw new ReglaNegocioException("El efectivo recibido no cubre el pago");
        CajaCobro registro = cobros.saveAndFlush(new CajaCobro(atencion, sesion, usuario, request.claveOperacion().toString(), huella,
                dinero(objetivo), dinero(efectivo > 0 ? request.recibido() : 0), dinero(efectivo > 0 ? request.recibido() - efectivo : 0)));
        // Distribución monetaria por producto y método. Los productos se cobran en unidades completas;
        // un mismo plato puede estar cubierto entre efectivo y Yape sin inventar fracciones de unidad.
        var porAplicar = new LinkedHashMap<String, Long>();
        seleccionados.forEach(p -> porAplicar.put(p.id(), p.precio() * p.cantidad()));
        CajaPago primero = null;
        for (var parte : request.partes()) {
            MetodoPagoCaja metodo = metodos.findByNombreAndActivoTrue(parte.metodo().toUpperCase(Locale.ROOT))
                    .orElseThrow(() -> new ReglaNegocioException("El método de pago no está disponible"));
            if (parte.importe() <= 0) throw new ReglaNegocioException("Los importes deben ser positivos");
            CajaPago pago = pagos.saveAndFlush(new CajaPago(registro, metodo, dinero(parte.importe()), texto(parte.referencia())));
            if (primero == null) primero = pago;
            long falta = parte.importe();
            for (var entrada : porAplicar.entrySet()) {
                long aplicar = Math.min(falta, entrada.getValue());
                if (aplicar == 0) continue;
                aplicaciones.save(new CajaPagoDetalle(pago, lineas.get(entrada.getKey()), dinero(aplicar)));
                entrada.setValue(entrada.getValue() - aplicar); falta -= aplicar;
                if (falta == 0) break;
            }
        }
        int numero = sql.queryForObject("select next value for dbo.boleta_numero", Integer.class);
        String cliente = texto(request.cliente());
        if (cliente.isEmpty()) cliente = texto(atencion.getNombreCliente());
        if (cliente.isEmpty()) cliente = "Consumidor final";
        CajaComprobante comprobante = comprobantes.saveAndFlush(new CajaComprobante(registro, primero, numero, cliente, texto(request.documento())));
        var consumo = new CajaResponse.Cuenta(cuenta.id(), cuenta.codigo(), cuenta.mesa(), cuenta.zona(), cuenta.cliente(), cuenta.mesero(), cuenta.creadaEn(), seleccionados, true);
        long base = BigDecimal.valueOf(objetivo).multiply(BigDecimal.valueOf(10000)).divide(BigDecimal.valueOf(10000L + tasa), 0, RoundingMode.HALF_UP).longValueExact();
        var boleta = new CajaResponse.Boleta(unidad(atencion.getTurno()), comprobante.getId(), "B001-" + String.format("%06d", numero),
                instante(registro.getFecha()), consumo, cliente, texto(request.documento()), nombre(usuario), List.of(cobro(registro)), objetivo, base, objetivo - base, tasa);
        comprobante.guardarContenido(json.writeValueAsString(boleta));
        if (objetivo == saldo) atencion.cerrarPorPago();
        eventos.publishEvent(new PedidosActualizados());
        return boleta;
    }

    private Map<String, Long> pagadoPorProducto(Integer id) {
        Map<String, Long> resultado = new HashMap<>();
        aplicaciones.findByPago_Atencion_IdAndPago_Estado(id, "CONFIRMADO")
                .forEach(a -> resultado.merge(a.getProducto().getId().toString(), centimos(a.getMonto()), Long::sum));
        return resultado;
    }
    private List<PedidoDetalle> lineas(Atencion atencion) {
        return pedidos.findByAtencion_IdOrderByFechaCreacionAsc(atencion.getId()).stream()
                .filter(p -> p.getFechaEnvio() != null && p.getEstado() != EstadoPedido.CANCELADO)
                .flatMap(p -> p.getDetalles().stream()).filter(d -> d.getEstadoItem() == EstadoItemPedido.ACTIVO && d.getPadre() == null).toList();
    }
    private CajaResponse.Cuenta cuenta(Atencion a) {
        var productos = lineas(a).stream().map(d -> {
            String entrada = d.getPedido().getDetalles().stream().filter(h -> h.getPadre() != null && Objects.equals(h.getPadre().getId(), d.getId()) && h.getEstadoItem() == EstadoItemPedido.ACTIVO)
                    .map(h -> h.getProducto().getNombre()).collect(Collectors.joining(" + "));
            return new CajaResponse.Producto(d.getId().toString(), d.getProducto().getNombre() + (entrada.isEmpty() ? "" : " + " + entrada), d.getCantidad(), centimos(d.getPrecioUnitario()));
        }).toList();
        long primerEnvio = pedidos.findByAtencion_IdOrderByFechaCreacionAsc(a.getId()).stream().map(Pedido::getFechaEnvio).filter(Objects::nonNull).min(LocalDateTime::compareTo).map(CajaService::instante).orElse(instante(a.getFechaInicio()));
        return new CajaResponse.Cuenta(a.getId(), a.codigoVisual(), a.getMesa() == null ? null : a.getMesa().getNumero(),
                a.getMesa() != null ? a.getMesa().getZona().getNombre() : "Para llevar", texto(a.getNombreCliente()), nombre(a.getMesero()), primerEnvio, productos,
                a.estaAbierta() && a.getEstado() == EstadoAtencion.PENDIENTE_PAGO);
    }
    private CajaResponse.Cobro cobro(CajaCobro c) {
        var partes = pagos.findByCobro_IdOrderByIdAsc(c.getId()).stream().map(p -> new CajaResponse.Parte(etiquetaMetodo(p.getMetodo().getNombre()), centimos(p.getMonto()), texto(p.getObservacion()))).toList();
        Map<String, Long> aplicado = new LinkedHashMap<>();
        aplicaciones.findByPago_Cobro_Id(c.getId()).forEach(a -> aplicado.merge(a.getProducto().getId().toString(), centimos(a.getMonto()), Long::sum));
        return new CajaResponse.Cobro(c.getId(), c.getAtencion().getId(), c.getSesion().getId(), instante(c.getFecha()), partes,
                aplicado.entrySet().stream().map(e -> new CajaResponse.Aplicacion(e.getKey(), e.getValue())).toList(), centimos(c.getRecibido()), centimos(c.getVuelto()));
    }
    private CajaResponse.Sesion sesion(CajaSesion s) {
        return new CajaResponse.Sesion(unidad(s.getTurno()), s.getId(), s.abierta(), instante(s.getApertura()), centimos(s.getFondo()),
                instante(s.getCierre()), s.getContado() == null ? null : centimos(s.getContado()), s.getEsperado() == null ? null : centimos(s.getEsperado()), texto(s.getObservacion()), s.getCerradoPor() == null ? "" : nombre(s.getCerradoPor()));
    }
    private CajaResponse.Movimiento movimiento(CajaMovimiento m) {
        return new CajaResponse.Movimiento(m.getId(), m.getSesion().getId(), "INGRESO".equals(m.getTipo()) ? "Ingreso" : "Egreso", centimos(m.getMonto()), m.getMotivo(), instante(m.getFecha()), nombre(m.getUsuario()));
    }
    private long esperado(CajaSesion s) {
        long efectivo = pagos.findBySesion_IdAndEstado(s.getId(), "CONFIRMADO").stream().filter(p -> "EFECTIVO".equals(p.getMetodo().getNombre())).mapToLong(p -> centimos(p.getMonto())).sum();
        long cambios = movimientos.findBySesion_IdOrderByFechaAsc(s.getId()).stream().mapToLong(m -> centimos(m.getMonto()) * ("INGRESO".equals(m.getTipo()) ? 1 : -1)).sum();
        return centimos(s.getFondo()) + efectivo + cambios;
    }
    private CajaSesion sesionAbierta(Integer id, Usuario usuario) {
        CajaSesion s = sesiones.findById(id).orElseThrow(() -> new RecursoNoEncontradoException("No se encontró la caja"));
        if (!Objects.equals(s.getUsuario().getId(), usuario.getId())) throw new OperacionNoAutorizadaException("Solo puedes operar tu propia caja");
        if (!s.abierta()) throw new ConflictoException("La caja ya está cerrada");
        return s;
    }
    private void exigirCobrable(Atencion a) {
        if (!a.estaAbierta()) throw new ConflictoException("Esta cuenta ya está cerrada o pagada");
        if (!Objects.equals(a.getTurno().getId(), turnoActual().getId())) throw new ConflictoException("La cuenta no pertenece al turno actual");
        if (a.getEstado() != EstadoAtencion.PENDIENTE_PAGO || a.cocinaPendiente()) throw new ConflictoException("Cocina debe confirmar Pedido terminado antes de cobrar");
        boolean borrador = pedidos.findByAtencion_IdOrderByFechaCreacionAsc(a.getId()).stream().anyMatch(p -> p.getEstado() == EstadoPedido.BORRADOR && !p.getDetalles().isEmpty());
        if (borrador) throw new ConflictoException("La mesa tiene productos sin enviar; el mesero debe revisarlos");
    }
    private Turno turnoActual() { return turnos.findFirstByEstadoInOrderByFechaAperturaDesc(EN_CURSO).orElseThrow(() -> new ConflictoException("No hay un turno abierto")); }
    private Usuario bloquearUsuario(String username) { Usuario u = exigirCaja(username); em.lock(u, LockModeType.PESSIMISTIC_WRITE); return u; }
    private Usuario exigirCaja(String username) {
        Usuario u = usuarios.findByUsername(Usuario.normalizarUsername(username)).orElseThrow(() -> new OperacionNoAutorizadaException("Se requiere una cuenta activa de caja"));
        if (!u.puedeIniciarSesion() || !(u.esAdministrador() || u.getRol().getNombre() == RolNombre.CAJA || "CAJA".equals(funciones.funcionActualDe(u))))
            throw new OperacionNoAutorizadaException("Se requiere la función Caja");
        return u;
    }
    private CajaResponse.Boleta leerBoleta(CajaComprobante c) { return json.readValue(c.getContenido(), CajaResponse.Boleta.class); }
    private String huella(Integer id, CajaRequest.Cobrar r) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest((id + ":" + json.writeValueAsString(r)).getBytes(StandardCharsets.UTF_8))); }
        catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
    private static long total(CajaResponse.Cuenta c) { return c.productos().stream().mapToLong(p -> p.precio() * p.cantidad()).sum(); }
    private static BigDecimal dinero(long c) { return BigDecimal.valueOf(c, 2); }
    private static long centimos(BigDecimal d) { return d.movePointRight(2).longValueExact(); }
    private static Long instante(LocalDateTime d) { return d == null ? null : d.toInstant(ZoneOffset.UTC).toEpochMilli(); }
    private static String texto(String s) { return s == null ? "" : s.trim(); }
    private static String nombre(Usuario u) { return (u.getNombre() + " " + texto(u.getApellido())).trim(); }
    private static String unidad(Turno t) { return t.getUnidad().getNombre().etiqueta(); }
    private static String etiquetaMetodo(String m) { return switch (m) { case "YAPE" -> "Yape"; case "PLIN" -> "Plin"; case "TARJETA" -> "Tarjeta"; case "TRANSFERENCIA" -> "Transferencia"; default -> "Efectivo"; }; }
}
