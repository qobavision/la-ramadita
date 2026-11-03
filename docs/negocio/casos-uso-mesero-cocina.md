# Casos de uso · Mesero y Cocina

Alcance de lo **implementado** en M06, M07 y M08 para el informe. No incluye Caja (M09). Actores: MESERO, COCINA, SUPERVISOR, ADMINISTRADOR. El administrador opera estos paneles con la misma cuenta.

## CU-01 Abrir mesa

**Actor:** Mesero. **Precondición:** turno abierto, mesa Disponible.

1. Entra a Mesas, elige zona y una mesa libre.
2. Indica comensales. El sistema crea atención `MESA`, mesa `OCUPADA`.
3. Si sale sin productos ni borrador, la mesa vuelve a Disponible (salida sin consumo).

**Post:** atención `ABIERTA` o, si salió vacía, `CERRADA` y mesa Disponible.

## CU-02 Armar y enviar pedido

**Actor:** Mesero. **Precondición:** atención abierta (mesa u origen Pedidos).

1. Elige platos de la carta vigente (criollo con entrada, ejecutivo con precio de menú, à la carte, bebidas).
2. Puede cantidad, comensal (P1, P2…), observación. Se guarda como `BORRADOR` en SQL.
3. Enviar cocina: el pedido pasa a `ENVIADO_COCINA`. En Mesas: **Esperando pedido**. En Cocina: tarjeta **Nuevo**. El reloj parte de ese primer envío.

Producto agotado: no se agrega (pantalla y backend).

## CU-03 Pedido para llevar

**Actor:** Mesero.

1. Nuevo pedido para llevar (sin mesa). Nombre del cliente al enviar.
2. Mismo flujo de borrador y envío. Código visual `#nnn` de la atención.
3. En Cocina aparece en todas las zonas mientras está Nuevo.
4. Si sale sin consumo, la atención se cierra y sale del listado Pedidos.

## CU-04 Anular línea pendiente

**Actor:** Mesero. **Precondición:** línea `PENDIENTE` / `ACTIVO`, pedido aún no en preparación.

1. Confirma anulación. Pasa a `CANCELADO` (y la entrada hija si existe). Historial `CANCELACION`.
2. Si cocina ya inició o el plato está preparado: no hay Anular; el API responde 409.

## CU-05 Adicional en la misma cuenta

**Actor:** Mesero. Mesa ocupada, esperando o por cobrar.

1. Agrega productos y envía. Es un **nuevo** `pedido` de la misma atención. El reloj no se reinicia.
2. Si cocina está En proceso: el adicional entra a esa preparación (mismo cocinero, no se anula).
3. Si cocina ya había terminado (mesa Por cobrar): la tarjeta vuelve a Nuevo; hay que **Iniciar preparación** otra vez solo para lo nuevo. La mesa pasa a Esperando pedido hasta el siguiente Pedido terminado.

## CU-06 Preparar en cocina

**Actor:** Cocinero (o Admin). **Precondición:** turno abierto.

1. Elige zona. Ve mesas de esa zona más para llevar sin afiliar.
2. **Iniciar preparación** (para llevar: se afilia a esa zona).
3. Checks opcionales; el mesero ve esos platos listos.
4. **Pedido terminado**: tarjeta Listo para recoger. Si no quedan envíos pendientes, mesa/atención **Por cobrar** (`PENDIENTE_PAGO`).
5. Otro cocinero ve el nombre y no puede operar (409), salvo administrador.

## CU-07 Apoyar otra sala

**Actor:** Cocinero. Cambia la píldora de zona (Terraza, Barranco, etc.). No cambia el rol. Un para llevar ya afiliado solo se ve en su zona.

## CU-08 Pantalla completa de cocina

**Actor:** Cocinero. Amplía el monitor (sin sidebar). Mismos pedidos; KPI sin Total; ocho tarjetas visibles (4×2) en escritorio. Esc o el botón flotante salen.

## CU-09 Consultar mesas ajenas

**Actor:** Mesero. Ve Libre / Ocupada / Esperando / Por cobrar de todo el salón. No ve el consumo de una atención que no es suya (403 al abrirla). Supervisor y Administrador sí ven todas.

## Fuera de alcance (aún)

Cobrar, liberar mesa con consumo, comprobantes, descuento de inventario, auto-listo de bebidas, marcar agotados desde cocina, alertas sonoras, impresión de comandas.
