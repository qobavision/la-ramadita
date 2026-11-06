package com.laramadita.backend.cocina.service;

import com.laramadita.backend.cocina.api.CocinaResponse;
import com.laramadita.backend.pedidos.model.*;
import com.laramadita.backend.pedidos.repository.*;
import com.laramadita.backend.pedidos.tiemporeal.PedidosActualizados;
import com.laramadita.backend.shared.error.*;
import com.laramadita.backend.turnos.model.EstadoTurno;
import com.laramadita.backend.turnos.repository.TurnoRepository;
import com.laramadita.backend.turnos.service.TurnoService;
import com.laramadita.backend.usuarios.model.*;
import com.laramadita.backend.usuarios.repository.UsuarioRepository;
import com.laramadita.backend.zonas.repository.ZonaRepository;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class CocinaService {
    private static final List<EstadoTurno> EN_CURSO = List.of(EstadoTurno.ABIERTO, EstadoTurno.EN_CIERRE);
    private static final List<EstadoPedido> VISIBLES = List.of(EstadoPedido.ENVIADO_COCINA, EstadoPedido.EN_PREPARACION, EstadoPedido.PREPARADO, EstadoPedido.CANCELADO);
    private final PedidoRepository pedidos;
    private final AtencionRepository atenciones;
    private final PedidoHistorialRepository historial;
    private final UsuarioRepository usuarios;
    private final TurnoRepository turnos;
    private final TurnoService funciones;
    private final ApplicationEventPublisher eventos;
    private final ZonaRepository zonas;

    public CocinaService(PedidoRepository pedidos, AtencionRepository atenciones, PedidoHistorialRepository historial,
            UsuarioRepository usuarios, TurnoRepository turnos, TurnoService funciones, ApplicationEventPublisher eventos,
            ZonaRepository zonas) {
        this.pedidos = pedidos;
        this.atenciones = atenciones;
        this.historial = historial;
        this.usuarios = usuarios;
        this.turnos = turnos;
        this.funciones = funciones;
        this.eventos = eventos;
        this.zonas = zonas;
    }

    @Transactional(readOnly = true)
    public CocinaResponse listar(String username) {
        Usuario usuario = exigirCocina(username);
        var salas = zonas.findAllByOrderByNombreAsc().stream().filter(z -> z.isActivo())
                .map(z -> new CocinaResponse.Zona(z.getId(), z.getNombre())).toList();
        var turno = turnos.findFirstByEstadoInOrderByFechaAperturaDesc(EN_CURSO);
        if (turno.isEmpty()) return new CocinaResponse("—", false, salas, List.of());
        var envios = pedidos.findByAtencion_Turno_IdAndAtencion_FechaFinIsNullAndEstadoInOrderByFechaEnvioAsc(turno.get().getId(), VISIBLES)
                .stream().filter(p -> p.getFechaEnvio() != null).toList();
        var grupos = envios.stream().collect(Collectors.groupingBy(p -> p.getAtencion().getId(), LinkedHashMap::new, Collectors.toList()));
        var ids = envios.stream().map(Pedido::getIniciadoPorUsuarioId).filter(Objects::nonNull).collect(Collectors.toSet());
        var responsables = usuarios.findAllById(ids).stream().collect(Collectors.toMap(Usuario::getId, u -> u));
        var tickets = grupos.values().stream()
                .filter(g -> g.stream().flatMap(p -> p.getDetalles().stream()).anyMatch(d -> d.getEstadoItem() == EstadoItemPedido.ACTIVO))
                .map(g -> CocinaResponse.Ticket.de(g, responsables, usuario)).toList();
        return new CocinaResponse(turno.get().getUnidad().getNombre().name(), true, salas, tickets);
    }

    public void iniciar(Integer atencionId, String username, Integer zonaId) {
        Usuario usuario = exigirCocina(username);
        List<Pedido> envios = bloquear(atencionId);
        exigirResponsable(envios, usuario);
        if (!envios.isEmpty() && zonaId != null) {
            envios.getFirst().getAtencion().afiliarDespacho(
                    zonas.findById(zonaId).filter(z -> z.isActivo()).orElse(null));
        }
        Integer responsable = envios.stream().filter(p -> p.getEstado() == EstadoPedido.EN_PREPARACION)
                .map(Pedido::getIniciadoPorUsuarioId).filter(Objects::nonNull).findFirst().orElse(usuario.getId());
        boolean hayPendientes = envios.stream()
                .filter(p -> p.getEstado() == EstadoPedido.ENVIADO_COCINA)
                .flatMap(p -> p.getDetalles().stream())
                .anyMatch(d -> d.getEstadoItem() == EstadoItemPedido.ACTIVO && d.getEstadoCocina() != EstadoCocinaItem.PREPARADO);
        if (!hayPendientes) {
            // Un reintento del mismo responsable no vuelve a tomar ni duplica el historial.
            if (envios.stream().anyMatch(p -> p.getEstado() == EstadoPedido.EN_PREPARACION)) return;
            throw new ConflictoException("No hay platos nuevos para preparar");
        }
        for (Pedido pedido : envios) {
            if (pedido.getEstado() != EstadoPedido.ENVIADO_COCINA) continue;
            if (pedido.getDetalles().stream().noneMatch(
                    d -> d.getEstadoItem() == EstadoItemPedido.ACTIVO && d.getEstadoCocina() != EstadoCocinaItem.PREPARADO)) {
                continue;
            }
            pedido.iniciarPreparacion(responsable);
            for (PedidoDetalle d : pedido.getDetalles()) {
                if (d.getEstadoItem() == EstadoItemPedido.ACTIVO && d.getEstadoCocina() == EstadoCocinaItem.PENDIENTE) {
                    historial.save(PedidoHistorial.cocina(d, usuario, EstadoCocinaItem.EN_PREPARACION));
                    d.iniciarPreparacion();
                }
            }
        }
        eventos.publishEvent(new PedidosActualizados());
    }

    public void preparar(Integer atencionId, Integer detalleId, String username) {
        Usuario usuario = exigirCocina(username);
        List<Pedido> envios = bloquear(atencionId);
        exigirResponsable(envios, usuario);
        if (envios.stream().anyMatch(p -> p.getEstado() == EstadoPedido.ENVIADO_COCINA
                && p.getDetalles().stream().anyMatch(d -> d.getEstadoItem() == EstadoItemPedido.ACTIVO))) {
            throw new ConflictoException("Primero inicia la preparación de la mesa");
        }
        PedidoDetalle seleccionado = detalleId == null ? null : envios.stream().flatMap(p -> p.getDetalles().stream())
                .filter(d -> Objects.equals(d.getId(), detalleId)).findFirst()
                .orElseThrow(() -> new RecursoNoEncontradoException("El plato no pertenece a esta atención"));
        if (seleccionado != null && seleccionado.getEstadoItem() != EstadoItemPedido.ACTIVO) {
            throw new ConflictoException("El plato está cancelado");
        }
        for (Pedido pedido : envios) {
            if (pedido.getEstado() != EstadoPedido.EN_PREPARACION) continue;
            for (PedidoDetalle d : pedido.getDetalles()) {
                if (d.getEstadoItem() == EstadoItemPedido.ACTIVO && d.getEstadoCocina() != EstadoCocinaItem.PREPARADO
                        && (seleccionado == null || d == seleccionado || d.getPadre() == seleccionado)) {
                    historial.save(PedidoHistorial.cocina(d, usuario, EstadoCocinaItem.PREPARADO));
                    d.preparar(usuario.getId());
                }
            }
            // Los checks avisan al mesero; solo Pedido listo confirma el envío completo.
            if (detalleId == null) pedido.completarSiEstaListo();
        }
        if (detalleId == null && !envios.isEmpty()) {
            Atencion atencion = envios.getFirst().getAtencion();
            atencion.sincronizarCobro(pedidos.findByAtencion_IdOrderByFechaCreacionAsc(atencion.getId()));
        }
        eventos.publishEvent(new PedidosActualizados());
    }

    private void exigirResponsable(List<Pedido> envios, Usuario usuario) {
        boolean ajeno = envios.stream().filter(p -> p.getEstado() == EstadoPedido.EN_PREPARACION)
                .map(Pedido::getIniciadoPorUsuarioId).filter(Objects::nonNull).anyMatch(id -> !Objects.equals(id, usuario.getId()));
        if (ajeno && !usuario.esAdministrador()) {
            throw new ConflictoException("Esta mesa ya está siendo preparada por otro cocinero");
        }
    }

    private List<Pedido> bloquear(Integer id) {
        Atencion atencion = atenciones.findLockedById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No se encontró la atención"));
        var turno = turnos.findFirstByEstadoInOrderByFechaAperturaDesc(EN_CURSO)
                .orElseThrow(() -> new ConflictoException("No hay un turno abierto"));
        if (!atencion.estaAbierta() || !Objects.equals(atencion.getTurno().getId(), turno.getId())) {
            throw new ConflictoException("La mesa no pertenece a una atención abierta del turno actual");
        }
        return pedidos.findByAtencion_IdOrderByFechaCreacionAsc(id).stream().filter(p -> p.getFechaEnvio() != null).toList();
    }

    private Usuario exigirCocina(String username) {
        Usuario usuario = usuarios.findByUsername(Usuario.normalizarUsername(username))
                .orElseThrow(() -> new OperacionNoAutorizadaException("Se requiere una cuenta activa de cocina"));
        if (!usuario.puedeIniciarSesion() || !(usuario.esAdministrador() || usuario.getRol().getNombre() == RolNombre.COCINA
                || "COCINA".equals(funciones.funcionActualDe(usuario)))) {
            throw new OperacionNoAutorizadaException("Se requiere la función Cocina");
        }
        return usuario;
    }
}
