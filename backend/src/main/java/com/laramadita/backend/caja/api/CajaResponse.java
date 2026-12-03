package com.laramadita.backend.caja.api;

import java.util.List;

/** Importes en céntimos, instantes UTC en milisegundos. Nunca usa precios del cliente. */
public final class CajaResponse {
    private CajaResponse() {}
    public record Producto(String id, String nombre, int cantidad, long precio) {}
    public record Cuenta(Integer id, String codigo, String mesa, String zona, String cliente, String mesero,
            long creadaEn, List<Producto> productos, boolean cobrable) {}
    public record Parte(String metodo, long importe, String referencia) {}
    public record Aplicacion(String productoId, long importe) {}
    public record Cobro(Integer id, Integer cuentaId, Integer cajaId, long fecha, List<Parte> partes,
            List<Aplicacion> aplicaciones, long recibido, long vuelto) {}
    public record Boleta(String unidad, Integer id, String numero, long fecha, Cuenta cuenta, String cliente,
            String documento, String cajero, List<Cobro> pagos, long total, long baseImponible, long impuesto, int tasaImpuesto) {}
    public record Precuenta(Cuenta cuenta, String unidad, long fecha, long total, long pagado, long saldo) {}
    public record Sesion(String unidad, Integer id, boolean abierta, Long apertura, long fondo, Long cierre,
            Long contado, Long esperado, String observacion, String cerradaPor) {}
    public record Movimiento(Integer id, Integer cajaId, String tipo, long importe, String motivo, long fecha, String responsable) {}
    public record Estado(List<Cuenta> cuentas, List<Cobro> cobros, List<Boleta> boletas, List<Movimiento> movimientos,
            Sesion caja, List<Sesion> cierres, boolean turnoAbierto) {}
}
