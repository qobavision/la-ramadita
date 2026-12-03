# Panel del administrador: datos reales

Estado al 9 de noviembre de 2026: Dashboard, Reportes / BI y Control de caja consultan Spring Boot y SQL Server. El generador de demostración fue retirado. Se conserva el diseño actual. Empleados, Usuarios y Accesos operativos ya tenían integración real.

## Fuente y permisos

`GET /api/v1/admin/analitica?desde=AAAA-MM-DD&hasta=AAAA-MM-DD&unidad=consolidado`

Parámetros opcionales: `compararDesde`, `compararHasta` (los dos o ninguno).
Unidades admitidas: `consolidado` (la interfaz dice **Ambos**), `restaurante`, `polleria`.
Rango inclusivo para el usuario, hasta 366 días por consulta. En SQL se convierte a instantes UTC y se consulta desde el inicio del primer día hasta antes del siguiente día al último, según America/Lima.

Solo ADMINISTRADOR puede consultar este endpoint. No utiliza el permiso de cajero para obtener información global. Las consultas son parametrizadas y de solo lectura; no crean ventas, sesiones ni stock.

El contrato devuelve las atenciones pagadas del rango y su referencia, líneas principales, medios de pago, sesiones que estuvieron abiertas en el rango, recaudación por fecha del pago, alertas actuales e intervalos de ocupación. Los importes viajan en **céntimos enteros**, como en Caja. Gráficos y resúmenes reutilizan el mismo resultado para evitar cifras contradictorias.

## Qué significa cada dato

| Dato | Fuente y regla |
| --- | --- |
| Ventas cobradas | Atenciones CERRADAS con consumo principal activo mayor que cero, totalmente cubierto por pagos CONFIRMADOS. Se suman esos pagos una sola vez y se usa la fecha de cierre de atención. |
| Cuentas pagadas | Una atención de la cohorte anterior = una cuenta; varios pagos, boletas parciales y adicionales no crean otra cuenta. Los cierres sin consumo quedan excluidos. |
| Promedio por cuenta | Ventas cobradas / cuentas pagadas, de las mismas atenciones y fechas. Cero si no hay cuentas. |
| Productos | Cantidad y precio unitario guardados en pedido_detalle. Excluye borradores, pedidos cancelados, líneas anuladas y componentes hijos. Los nombres y categorías provienen del catálogo actual; las boletas conservan su propia copia histórica. |
| Gráficos y horarios de ventas | Usan la fecha/hora de cierre de esas cuentas, en Lima, incluyendo las horas después de medianoche. No miden llegadas ni cada pago parcial. |
| Ventas por negocio | Unidad de la atención a través del turno; Ambos suma Restaurante y Pollería. Una sola unidad distribuye sus ventas entre Mesa y Para llevar. |
| Total recaudado de Caja | Todos los pagos CONFIRMADOS fechados en el rango, incluso parciales de cuentas abiertas. Por eso puede diferir de Ventas cobradas. No suma fondos, movimientos ni comprobantes otra vez. |
| Sesiones | Las que estuvieron abiertas en algún momento del rango; el detalle conserva los montos de toda esa sesión, aunque comenzara antes. Las fechas de apertura y cierre se muestran por separado. |
| Cierres y diferencias | Solo cierres cuya fecha de cierre pertenece al rango. Contado menos esperado; faltantes y sobrantes se muestran separados. |
| Efectivo esperado | En abiertas: fondo + pagos en Efectivo + ingresos − egresos. En cerradas: el esperado registrado al cerrar, conservando contado, responsable y observación. Los medios digitales quedan fuera del efectivo físico. |
| Cuentas por cobrar | Estado actual PENDIENTE_PAGO y saldo positivo: consumo activo menos pagos confirmados. No es una reconstrucción histórica del rango seleccionado. |
| Insumos por debajo del mínimo | Stock actual < stock mínimo de insumos activos del inventario compartido. El número dejó de ser fijo. |

## Hora pico

El cuarto indicador muestra la ocupación registrada. La tarjeta solo enseña el horario ganador, en grande, y una línea: «Horario con más afluencia». No escribe cuántas mesas hubo ni compara con el periodo anterior.

- En Ambos hay dos líneas, con un punto azul o verde: «Restaurante de 3 a 4 p. m.» y «Pollería de 11 a. m. a 12 p. m.».
- Con un solo negocio no se repite el nombre. El horario va al tamaño de las otras cifras: «3 a 4 p. m.».
- Sin ocupación: «—» y «Sin ocupación registrada».

El cálculo, que no se imprime en la tarjeta, sigue estas reglas:

- Se usan atenciones MESA, desde fecha_inicio hasta fecha_fin. Una atención aún abierta se recorta al instante de consulta. No depende del estado breve OCUPADA de la mesa.
- Los estados de espera, preparación y por cobrar forman parte de ese intervalo. Para llevar no ocupa mesa.
- Una mesa se cuenta como máximo una vez en un instante. Los intervalos son [inicio, fin): al cerrar deja de contar inmediatamente. Se soportan cruces de medianoche y atenciones iniciadas antes del rango.
- En un día se busca la hora con el máximo de mesas simultáneas. En varios días, la franja con mayor promedio de mesas ocupadas: tiempo de mesas ocupado / tiempo observado de esa franja, incluyendo horas sin ocupación.
- Es una aproximación a la permanencia usando los registros del sistema. No conoce la salida física de los comensales si pagan y continúan sentados, ni cuenta personas.

## Pantallas del administrador

- Dashboard: ventas cobradas, cuentas pagadas, promedio por cuenta, hora pico, gráfico del periodo y resumen por negocio. «Ver análisis» abre Reportes en Importes por día.
- Reportes: Productos, Horarios de atención, Importes por día y Análisis inteligente. El análisis repite los cobros del filtro en tarjetas; no hay un modelo de inteligencia artificial.
- Control de caja: «Cierres de caja», con dos barras (Debía haber y Se contó). Hoy y Ayer muestran cada cierre; la semana, cada día; el mes y los rangos de más de siete días, cada semana. Si un grupo junta faltante y sobrante, el rótulo es «Con diferencia», aunque los montos se compensen.
- Accesos operativos: entrada a Supervisión, Mesero, Cocina y Caja. «Volver a Administrador» está junto al nombre y regresa a esta pestaña.

## Comparaciones

Dashboard conserva las decisiones aprobadas: Hoy/Ayer frente al mismo día de la semana anterior; semana frente a los mismos días de la anterior; mes hasta la fecha frente a los mismos días del mes pasado, limitado por su último día. Se muestra el año cuando las fechas lo requieren.

Reportes conserva su comparación contra el intervalo inmediatamente anterior de igual duración. El rango personalizado no compara en ninguna pantalla. Sin una referencia mayor que cero se muestra «Sin base de comparación», sin inventar un crecimiento porcentual.

## Carga, errores y actualización

Un rango sin registros muestra cero o listas vacías. Un fallo HTTP se muestra como error con Reintentar, separado de un resultado vacío. Cambiar filtros cancela la petición anterior. Los eventos WebSocket de pedidos/pagos/sesiones invalidan la consulta mediante el servicio existente; el cambio de fecha local actualiza las consultas de periodos relativos.

El Supervisor ya consulta `/api/v1/supervision/operacion`: sus cajas proceden de caja_sesiones y de cobros reales del turno actual. Esa vista operativa se conserva; el Administrador consulta el histórico global de solo lectura. Empleados y Usuarios siguen utilizando sus servicios HTTP existentes, sin cambios en sus reglas.

## Límites explícitos

No se presentan ganancia neta, margen real, merma histórica, satisfacción ni clientes recurrentes: el modelo no registra información suficiente. Los importes de productos son ventas, no ganancias. No se incorporan devoluciones ni correcciones de cobros.

La consulta está acotada por fechas, no pagina las líneas en el servidor. Si el volumen anual crece mucho, conviene trasladar los agrupamientos visuales a proyecciones SQL y paginar los detalles. No se requiere una librería de gráficos ni un servicio de pago.

No se creó ni modificó ninguna migración. Flyway sigue habilitado y JPA sigue con `ddl-auto=validate`.

## Validación realizada

- Backend: 259 pruebas correctas en la ejecución completa. Incluye 21 escenarios SQL de Caja; cinco verifican específicamente analítica, permisos, fechas Lima, pagos parciales/mixtos, componentes, anulados y rangos vacíos. Las escrituras de prueba se revierten.
- Frontend: 176 pruebas correctas; los 19 escenarios específicos de Administrador también se ejecutaron por separado después del último ajuste visual.
- Angular compila. Permanecen advertencias de tamaño SCSS en admin-layout.scss y panel-layout.scss; no se elevaron los presupuestos.
- SQL Server respondió con versión 17.0.1000.7. Flyway validó las 18 migraciones y confirmó esquema dbo en versión 18, sin migraciones pendientes. El contexto JPA inició correctamente con validación del esquema.
- El endpoint se probó mediante MockMvc con servicios y SQL reales; las pruebas de componentes Angular usan HTTP controlado exclusivamente dentro de las pruebas. No se realizó una prueba completa de navegador con el login del dueño.
- El trabajo de administrador sigue en `feature/dashboard-dueno`. El diseño final del supervisor (búsqueda y paginación de Compras e Inventario) ya está en el commit `981b4e9`.
