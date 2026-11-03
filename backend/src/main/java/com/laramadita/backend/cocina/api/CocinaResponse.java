package com.laramadita.backend.cocina.api;

import com.laramadita.backend.pedidos.model.*;
import com.laramadita.backend.usuarios.model.Usuario;
import java.time.ZoneOffset;
import java.util.*;

public record CocinaResponse(String unidad, boolean turnoAbierto, List<Zona> zonas, List<Ticket> pedidos) {
    public record Zona(Integer id, String nombre) {}
    public record Plato(Integer id, Integer pedidoId, String nombre, int cantidad, String observacion,
            String entrada, String estadoItem, String estadoCocina, boolean adicional) {}
    public record Ticket(Integer id, String codigo, String estado, String mesa, Integer zonaId, String zona,
            String cliente, String mesero, long enviadoEn, Long preparadoEn, Integer cocineroId,
            String cocinero, boolean puedeOperar, List<Plato> platos) {
        public static Ticket de(List<Pedido> envios, Map<Integer, Usuario> usuarios, Usuario actual) {
            var primero = envios.getFirst();
            var atencion = primero.getAtencion();
            var mesa = atencion.getMesa();
            String estado = envios.stream().anyMatch(p -> p.getEstado() == EstadoPedido.EN_PREPARACION)
                    ? "EN_PREPARACION" : envios.stream().anyMatch(p -> p.getEstado() == EstadoPedido.ENVIADO_COCINA
                        && p.getDetalles().stream().anyMatch(d -> d.getEstadoItem() == EstadoItemPedido.ACTIVO))
                    ? "ENVIADO_COCINA" : "PREPARADO";
            Integer responsable = envios.stream()
                    .filter(p -> p.getEstado().name().equals(estado))
                    .filter(p -> p.getIniciadoPorUsuarioId() != null)
                    .max(Comparator.comparing(Pedido::getFechaInicioPreparacion, Comparator.nullsFirst(Comparator.naturalOrder()))
                            .thenComparing(Pedido::getId))
                    .map(Pedido::getIniciadoPorUsuarioId).orElse(null);
            Long preparado = "PREPARADO".equals(estado) ? envios.stream().map(Pedido::getFechaPreparado)
                    .filter(Objects::nonNull).max(java.time.LocalDateTime::compareTo)
                    .map(f -> f.toInstant(ZoneOffset.UTC).toEpochMilli()).orElse(null) : null;
            long inicio = envios.stream().map(Pedido::getFechaEnvio).min(java.time.LocalDateTime::compareTo)
                    .orElseThrow().toInstant(ZoneOffset.UTC).toEpochMilli();
            var zona = mesa != null ? mesa.getZona() : atencion.getZonaDespacho();
            return new Ticket(atencion.getId(), atencion.codigoVisual(), estado,
                    mesa == null ? null : (mesa.getNumero().length() < 2 ? "0" + mesa.getNumero() : mesa.getNumero()),
                    zona == null ? null : zona.getId(), mesa == null ? "Para llevar" : zona.getNombre(),
                    atencion.getNombreCliente(), nombreCorto(atencion.getMesero()), inicio, preparado, responsable,
                    responsable == null ? null : nombreCorto(usuarios.get(responsable)),
                    responsable == null || Objects.equals(responsable, actual.getId()) || actual.esAdministrador(),
                    envios.stream().flatMap(p -> p.getDetalles().stream().filter(d -> d.getPadre() == null)
                        .map(d -> new Plato(d.getId(), p.getId(), d.getProducto().getNombre(), d.getCantidad(), d.getObservacion(),
                            p.getDetalles().stream().filter(h -> h.getPadre() == d).map(h -> h.getProducto().getNombre()).findFirst().orElse(null),
                            d.getEstadoItem().name(), d.getEstadoCocina().name(), p != primero))).toList());
        }
    }

    static String nombreCorto(Usuario usuario) {
        if (usuario == null) return "";
        Locale idioma = Locale.forLanguageTag("es-PE");
        String nombre = usuario.getNombre().strip().split("\\s+")[0].toLowerCase(idioma);
        nombre = nombre.substring(0, 1).toUpperCase(idioma) + nombre.substring(1);
        String apellido = usuario.getApellido();
        return apellido == null || apellido.isBlank() ? nombre : nombre + " " + apellido.strip().substring(0, 1).toUpperCase(idioma) + ".";
    }
}
