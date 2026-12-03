package com.laramadita.backend.reportes.api;

import java.util.List;

/** Importes en céntimos; fechas y horas de presentación en America/Lima. */
public record AnaliticaResponse(List<Venta> ventas, List<Venta> anteriores, List<Sesion> cajas,
        List<Dato> metodos, long recaudado, long pendientes, int cuentasPendientes, int stockBajo,
        List<Ocupacion> ocupaciones, List<Ocupacion> ocupacionesAnteriores, long generadoEn) {
    public record Producto(int id, String nombre, String categoria, String unidad, long precio) {}
    public record Linea(Producto producto, int cantidad, long importe) {}
    public record Parte(String metodo, long importe) {}
    public record Venta(int id, String codigo, String fecha, String hora, String unidad,
            String modalidad, String referencia, List<Linea> lineas, List<Parte> pagos, long total) {}
    public record Dato(String etiqueta, long valor, String color) {}
    public record Movimiento(String hora, String tipo, String motivo, long importe, String responsable) {}
    public record Sesion(int id, String fecha, String unidad, String cajero, String apertura, String cierre,
            String fechaCierre, long cobrado, long fondo, long ingresos, long egresos, long esperado, Long contado,
            Long diferencia, List<Dato> metodos, List<Movimiento> movimientos, String observacion, String cerradaPor) {}
    public record Ocupacion(int mesa, String unidad, long inicio, Long fin) {}
}

