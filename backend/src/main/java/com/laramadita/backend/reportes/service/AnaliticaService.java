package com.laramadita.backend.reportes.service;

import com.laramadita.backend.reportes.api.AnaliticaResponse;
import com.laramadita.backend.reportes.api.AnaliticaResponse.*;
import com.laramadita.backend.shared.error.ReglaNegocioException;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.jdbc.core.namedparam.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AnaliticaService {
    private static final ZoneId LIMA = ZoneId.of("America/Lima");
    private static final String[] METODOS = {"Efectivo", "Yape", "Plin", "Tarjeta", "Transferencia"};
    private static final String[] COLORES = {"#2563eb", "#10b981", "#8b5cf6", "#f59e0b", "#64748b"};
    // Agregaciones independientes: nunca multiplicar los pagos al unir líneas y medios.
    private static final String CONSUMO = """
        SELECT p.atencion_id, SUM(d.cantidad * d.precio_unitario) total
        FROM dbo.pedidos p JOIN dbo.pedido_detalle d ON d.pedido_id=p.pedido_id
        WHERE p.estado NOT IN ('BORRADOR','CANCELADO') AND d.estado_item='ACTIVO' AND d.padre_id IS NULL
        GROUP BY p.atencion_id
        """;
    private static final String PAGADO = """
        SELECT atencion_id, SUM(monto) total FROM dbo.pagos WHERE estado='CONFIRMADO' GROUP BY atencion_id
        """;
    private static final String UNIDAD = " AND (:unidad='consolidado' OR LOWER(u.nombre)=:unidad) ";
    private static final String ATENCIONES = """
        FROM dbo.atenciones a JOIN dbo.turnos t ON t.turno_id=a.turno_id
        JOIN dbo.unidades_negocio u ON u.unidad_negocio_id=t.unidad_negocio_id
        """;
    private static final String COHORTE = ATENCIONES + " JOIN (" + CONSUMO + ") c ON c.atencion_id=a.atencion_id "
        + " JOIN (" + PAGADO + ") pg ON pg.atencion_id=a.atencion_id "
        + " WHERE a.estado='CERRADA' AND c.total>0 AND pg.total>=c.total "
        + " AND a.fecha_fin>=:desde AND a.fecha_fin<:hasta " + UNIDAD;
    // Sesiones que estuvieron abiertas en algún momento del rango, no solamente las inauguradas en él.
    private static final String SESIONES = """
        FROM dbo.caja_sesiones s JOIN dbo.turnos t ON t.turno_id=s.turno_id
        JOIN dbo.unidades_negocio u ON u.unidad_negocio_id=t.unidad_negocio_id
        WHERE s.fecha_apertura<:hasta AND (s.fecha_cierre IS NULL OR s.fecha_cierre>=:desde)
        """ + UNIDAD;
    private final NamedParameterJdbcTemplate sql;
    private final Clock reloj;
    public AnaliticaService(NamedParameterJdbcTemplate sql, Clock reloj) { this.sql=sql; this.reloj=reloj; }

    public AnaliticaResponse consultar(LocalDate desde, LocalDate hasta, String unidad, LocalDate anteriorDesde, LocalDate anteriorHasta) {
        validar(desde,hasta);
        if (!Set.of("consolidado","restaurante","polleria").contains(unidad))
            throw new ReglaNegocioException("Unidad de negocio inválida.");
        if ((anteriorDesde==null)!=(anteriorHasta==null)) throw new ReglaNegocioException("Completa las dos fechas de comparación.");
        var p=parametros(desde,hasta,unidad);
        List<Venta> anteriores=List.of(); List<Ocupacion> anterioresOcupacion=List.of();
        if(anteriorDesde!=null) {
            validar(anteriorDesde,anteriorHasta);
            var anterior=parametros(anteriorDesde,anteriorHasta,unidad);
            anteriores=ventas(anterior); anterioresOcupacion=ocupaciones(anterior);
        }
        var actuales=ventas(p);
        List<Dato> metodos=metodos("""
            SELECT mp.nombre, SUM(p.monto) monto FROM dbo.pagos p
            JOIN dbo.metodos_pago mp ON mp.metodo_pago_id=p.metodo_pago_id
            JOIN dbo.caja_sesiones s ON s.caja_sesion_id=p.caja_sesion_id
            JOIN dbo.turnos t ON t.turno_id=s.turno_id
            JOIN dbo.unidades_negocio u ON u.unidad_negocio_id=t.unidad_negocio_id
            WHERE p.estado='CONFIRMADO' AND p.fecha_pago>=:desde AND p.fecha_pago<:hasta
            """ + UNIDAD + " GROUP BY mp.nombre", p);
        var pendiente=sql.queryForMap("SELECT COUNT(*) cuentas, COALESCE(SUM(c.total-COALESCE(pg.total,0)),0) saldo "
            + ATENCIONES + " JOIN ("+CONSUMO+") c ON c.atencion_id=a.atencion_id LEFT JOIN ("+PAGADO+") pg ON pg.atencion_id=a.atencion_id "
            + " WHERE a.estado='PENDIENTE_PAGO' AND c.total>COALESCE(pg.total,0) "+UNIDAD,p);
        int stock=sql.queryForObject("SELECT COUNT(*) FROM dbo.insumos WHERE activo=1 AND stock_actual<stock_minimo",p,Integer.class);
        return new AnaliticaResponse(actuales,anteriores,cajas(p),metodos,metodos.stream().mapToLong(Dato::valor).sum(),
            centimos((BigDecimal)pendiente.get("saldo")), ((Number)pendiente.get("cuentas")).intValue(),stock,
            ocupaciones(p),anterioresOcupacion,reloj.millis());
    }
    public static void validar(LocalDate desde, LocalDate hasta) {
        if(desde==null||hasta==null||hasta.isBefore(desde)||ChronoUnit.DAYS.between(desde,hasta)>365)
            throw new ReglaNegocioException("Elige fechas válidas, hasta 366 días por consulta.");
    }
    private static MapSqlParameterSource parametros(LocalDate desde, LocalDate hasta,String unidad) {
        return new MapSqlParameterSource("desde",utc(desde)).addValue("hasta",utc(hasta.plusDays(1))).addValue("unidad",unidad);
    }
    private List<Venta> ventas(MapSqlParameterSource p) {
        // Las subconsultas usan el mismo rango, sin N+1 ni listas de IDs sin límite.
        String ids="SELECT a.atencion_id "+COHORTE;
        var lineas=new HashMap<Integer,List<Linea>>();
        sql.query("""
            SELECT pe.atencion_id, pr.producto_id, pr.nombre, pr.categoria, pr.ambito, d.cantidad, d.precio_unitario
            FROM dbo.pedidos pe JOIN dbo.pedido_detalle d ON d.pedido_id=pe.pedido_id
            JOIN dbo.productos pr ON pr.producto_id=d.producto_id
            WHERE pe.estado NOT IN ('BORRADOR','CANCELADO') AND d.estado_item='ACTIVO' AND d.padre_id IS NULL
            AND pe.atencion_id IN (
            """+ids+") ORDER BY d.pedido_detalle_id",p,(org.springframework.jdbc.core.RowCallbackHandler)r-> {
                String ambito=r.getString("ambito");
                var producto=new Producto(r.getInt("producto_id"),r.getString("nombre"),categoria(r.getString("categoria")),
                    "AMBOS".equals(ambito)?"ambas":ambito.toLowerCase(Locale.ROOT),centimos(r.getBigDecimal("precio_unitario")));
                int cantidad=r.getInt("cantidad");
                lineas.computeIfAbsent(r.getInt("atencion_id"),k->new ArrayList<>()).add(new Linea(producto,cantidad,producto.precio()*cantidad));
            });
        var pagos=new HashMap<Integer,List<Parte>>();
        sql.query("""
            SELECT p.atencion_id, mp.nombre, SUM(p.monto) monto FROM dbo.pagos p
            JOIN dbo.metodos_pago mp ON mp.metodo_pago_id=p.metodo_pago_id
            WHERE p.estado='CONFIRMADO' AND p.atencion_id IN (
            """+ids+") GROUP BY p.atencion_id,mp.nombre",p,(org.springframework.jdbc.core.RowCallbackHandler)r->
                pagos.computeIfAbsent(r.getInt("atencion_id"),k->new ArrayList<>()).add(new Parte(metodo(r.getString("nombre")),centimos(r.getBigDecimal("monto")))));
        return sql.query("SELECT a.atencion_id,a.fecha_fin,a.tipo_atencion,a.nombre_cliente,LOWER(u.nombre) unidad,pg.total,"
            +"(SELECT m.numero FROM dbo.mesas m WHERE m.mesa_id=a.mesa_id) mesa "+COHORTE+" ORDER BY a.fecha_fin,a.atencion_id",p,(r,i)-> {
                int id=r.getInt("atencion_id"); var fecha=local(r,"fecha_fin");
                boolean mesa="MESA".equals(r.getString("tipo_atencion"));
                return new Venta(id,"#"+id,fecha.toLocalDate().toString(),hora(fecha),r.getString("unidad"),
                    mesa?"Mesa":"Para llevar",mesa?"Mesa "+r.getString("mesa"):Objects.requireNonNullElse(r.getString("nombre_cliente"),"Para llevar"),
                    lineas.getOrDefault(id,List.of()),pagos.getOrDefault(id,List.of()),centimos(r.getBigDecimal("total")));
            });
    }
    private List<Sesion> cajas(MapSqlParameterSource p) {
        String ids="SELECT s.caja_sesion_id "+SESIONES;
        var medios=new HashMap<Integer,Map<String,Long>>();
        sql.query("""
            SELECT p.caja_sesion_id,mp.nombre,SUM(p.monto) monto FROM dbo.pagos p
            JOIN dbo.metodos_pago mp ON mp.metodo_pago_id=p.metodo_pago_id
            WHERE p.estado='CONFIRMADO' AND p.caja_sesion_id IN (
            """+ids+") GROUP BY p.caja_sesion_id,mp.nombre",p,(org.springframework.jdbc.core.RowCallbackHandler)r->
                medios.computeIfAbsent(r.getInt(1),k->new LinkedHashMap<>()).put(metodo(r.getString(2)),centimos(r.getBigDecimal(3))));
        var movimientos=new HashMap<Integer,List<Movimiento>>();
        sql.query("""
            SELECT m.*,CONCAT(us.nombre,' ',us.apellido) responsable FROM dbo.caja_movimientos m
            JOIN dbo.usuarios us ON us.usuario_id=m.usuario_id WHERE m.caja_sesion_id IN (
            """+ids+") ORDER BY m.fecha_movimiento,m.movimiento_caja_id",p,(org.springframework.jdbc.core.RowCallbackHandler)r->
                movimientos.computeIfAbsent(r.getInt("caja_sesion_id"),k->new ArrayList<>()).add(new Movimiento(
                    local(r,"fecha_movimiento").toString().replace('T',' '),"INGRESO".equals(r.getString("tipo"))?"Ingreso":"Egreso",
                    r.getString("motivo"),centimos(r.getBigDecimal("monto")),r.getString("responsable").trim())));
        return sql.query("SELECT s.*,LOWER(u.nombre) unidad,"
            +"(SELECT CONCAT(us.nombre,' ',us.apellido) FROM dbo.usuarios us WHERE us.usuario_id=s.usuario_apertura_id) cajero,"
            +"(SELECT CONCAT(us.nombre,' ',us.apellido) FROM dbo.usuarios us WHERE us.usuario_id=s.usuario_cierre_id) cerrada_por "
            +SESIONES+" ORDER BY s.fecha_apertura DESC,s.caja_sesion_id DESC",p,(r,i)-> {
                int id=r.getInt("caja_sesion_id"); var fecha=local(r,"fecha_apertura"); var cierre=local(r,"fecha_cierre");
                var metodos=datosMetodos(medios.getOrDefault(id,Map.of())); var mov=movimientos.getOrDefault(id,List.of());
                long ingreso=mov.stream().filter(m->m.tipo().equals("Ingreso")).mapToLong(Movimiento::importe).sum();
                long egreso=mov.stream().filter(m->m.tipo().equals("Egreso")).mapToLong(Movimiento::importe).sum();
                long fondo=centimos(r.getBigDecimal("monto_inicial"));
                long esperado=cierre==null?fondo+metodos.getFirst().valor()+ingreso-egreso:centimos(r.getBigDecimal("efectivo_esperado"));
                Long contado=r.getBigDecimal("efectivo_real")==null?null:centimos(r.getBigDecimal("efectivo_real"));
                return new Sesion(id,fecha.toLocalDate().toString(),r.getString("unidad"),r.getString("cajero").trim(),hora(fecha),
                    cierre==null?null:cierre.toLocalDate()+" "+hora(cierre),cierre==null?null:cierre.toLocalDate().toString(),
                    metodos.stream().mapToLong(Dato::valor).sum(),fondo,ingreso,egreso,esperado,contado,contado==null?null:contado-esperado,
                    metodos,mov,r.getString("observacion_cierre"),r.getString("cerrada_por"));
            });
    }
    private List<Ocupacion> ocupaciones(MapSqlParameterSource p) {
        return sql.query("SELECT a.mesa_id,LOWER(u.nombre) unidad,a.fecha_inicio,a.fecha_fin "+ATENCIONES
            +" WHERE a.tipo_atencion='MESA' AND a.fecha_inicio<:hasta AND (a.fecha_fin IS NULL OR a.fecha_fin>:desde) "+UNIDAD,
            p,(r,i)->new Ocupacion(r.getInt("mesa_id"),r.getString("unidad"),epoch(r,"fecha_inicio"),r.getTimestamp("fecha_fin")==null?null:epoch(r,"fecha_fin")));
    }
    private List<Dato> metodos(String consulta,MapSqlParameterSource p) {
        var mapa=new LinkedHashMap<String,Long>();
        sql.query(consulta,p,(org.springframework.jdbc.core.RowCallbackHandler)r->mapa.put(metodo(r.getString(1)),centimos(r.getBigDecimal(2))));
        return datosMetodos(mapa);
    }
    private static List<Dato> datosMetodos(Map<String,Long> mapa) {
        var datos=new ArrayList<Dato>();
        for(int i=0;i<METODOS.length;i++) datos.add(new Dato(METODOS[i],mapa.getOrDefault(METODOS[i],0L),COLORES[i]));
        mapa.forEach((nombre,valor)-> { if(!Arrays.asList(METODOS).contains(nombre)) datos.add(new Dato(nombre,valor,"#64748b")); });
        return datos;
    }
    private static String metodo(String nombre) {
        for (String etiqueta : METODOS) if (etiqueta.equalsIgnoreCase(nombre)) return etiqueta;
        return nombre;
    }
    private static long centimos(BigDecimal monto) { return monto.movePointRight(2).longValueExact(); }
    private static LocalDateTime utc(LocalDate d) { return d.atStartOfDay(LIMA).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime(); }
    private static LocalDateTime local(ResultSet r,String campo)throws SQLException {
        var t=r.getTimestamp(campo); return t==null?null:t.toLocalDateTime().atZone(ZoneOffset.UTC).withZoneSameInstant(LIMA).toLocalDateTime();
    }
    private static long epoch(ResultSet r,String campo)throws SQLException { return r.getTimestamp(campo).toLocalDateTime().toInstant(ZoneOffset.UTC).toEpochMilli(); }
    private static String hora(LocalDateTime t) { return t.toLocalTime().toString().substring(0,5); }
    private static String categoria(String c) {
        return switch(c) { case "MENU"->"Menús"; case "BEBIDA"->"Bebidas"; case "COMBO"->"Combos";
            case "POLLO_A_LA_BRASA"->"Brasa"; case "PLATO_EJECUTIVO"->"Platos ejecutivos"; case "PLATO_MARINO"->"Marinos";
            default -> c.substring(0,1)+c.substring(1).toLowerCase(Locale.ROOT).replace('_',' '); };
    }
}

