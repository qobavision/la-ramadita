# Auditoría técnica integral — La Ramadita

## 1. Resumen ejecutivo

**Fecha:** 16 de noviembre de 2026, America/Lima. **Rama examinada:** `feature/panel-mesero`. **Commit:** `82e5dc1d5694bb16d94b7ea3cd480f4939682b84`.

**Dictamen: el sistema no está listo para entregarse tal como está.** La arquitectura y una parte considerable de la operación están bien resueltas. Los impedimentos principales son concretos: una vulnerabilidad de identidad en JWT reproducida en memoria, validaciones incompletas al construir menús, riesgos de integridad y reintento en compras/inventario/caja, y falta de exclusión común para cerrar turnos. Además, el build de producción de Angular falla.

| Clasificación | Cantidad de hallazgos únicos |
| --- | ---: |
| CRÍTICO | 10: C01–C10 |
| IMPORTANTE | 20: I01–I20 |
| MEJORA | 10: M01–M10 |
| NO TOCAR | 8 decisiones de conservación: N01–N08 |

Las referencias a esos identificadores en las secciones temáticas **no suman hallazgos adicionales**. Los diez críticos incluyen defectos reproducidos, rutas inválidas demostrables por código y riesgos de concurrencia con una secuencia concreta; no significa que hayan ocurrido diez incidentes en la base local.

Los cinco riesgos principales son:

1. **Identidad y acceso:** reutilizar un username puede hacer que un JWT de otra persona adquiera permisos de la nueva cuenta, incluso ADMINISTRADOR (C01).
2. **Consumo sin cobrar:** `entradaProductoId` permite asociar un producto arbitrario a precio cero, sin comprobar que sea una entrada válida de ese menú (C02).
3. **Inventario e historial:** ediciones concurrentes pueden perder stock; cambiar unidades reescribe datos históricos con redondeos; repetir una recepción parcial puede volver a ingresar mercadería (C03–C05, C08).
4. **Dinero y cierre operativo:** un reintento puede duplicar un movimiento de caja; cerrar turnos compite con nuevas cajas/atenciones y la limpieza posterior puede cerrar atenciones sin comprobar el saldo (C06–C07).
5. **Disponibilidad y separación de sesiones:** existen dependencias con avisos de seguridad aplicables y estados de Mesero que sobreviven al cambio de usuario (C09–C10).

La corrección debe conservar el monolito modular, SQL Server, Flyway, los flujos de cocina aprobados y el cobro transaccional e idempotente existente. No se justifica migrar a microservicios ni introducir infraestructura empresarial.

## 2. Estado general

### Alcance, método y límites

Se revisaron el código versionado, los cinco paneles, servicios HTTP, seguridad y MFA, entidades/repositorios, consultas analíticas, WebSocket, imágenes, configuración, scripts, migraciones V1–V20, pruebas y documentación. Se contrastaron los documentos actuales con las dos fuentes DOCX y el PDF original; las decisiones vigentes de `AGENTS.md` tienen prioridad.

La auditoría combina lectura estática, compilación/pruebas seleccionadas, consultas **SELECT** a la base local y una reproducción de JWT exclusivamente en memoria. No se iniciaron Spring Boot, Flyway, tareas programadas ni pruebas de integración contra la base real: arrancar esas piezas podría escribir datos aun cuando una prueba termine con rollback. No se ejecutaron scripts de limpieza ni pruebas de explotación contra usuarios, pedidos o pagos reales.

No se modificaron código, configuraciones, migraciones ni datos; tampoco se cambió de rama ni se realizó commit/push. El único archivo solicitado para crear es este informe. El directorio no versionado preexistente `docs/documentacion/` se conservó.

Convenciones para referencias abreviadas: **B/** = `backend/src/main/java/com/laramadita/backend/`; **F/** = `frontend/src/app/`; **SQL/** = `backend/src/main/resources/db/migration/`. Los números después de `:` indican líneas de la versión examinada. Se incluyen enlaces relativos al repositorio en los archivos principales de cada hallazgo.

| Área | Evidencia del estado actual | Evaluación |
| --- | --- | --- |
| Estructura | 531 archivos versionados; frontend y backend separados | Coherente con el proyecto oficial |
| Backend | 220 archivos Java principales, 33 entidades; 35 archivos Java de pruebas | Organización por dominios razonable; coordinación transaccional incompleta |
| Frontend | 179 archivos TS/HTML/SCSS bajo `src`, incluidas pruebas; 32 archivos `.spec.ts` | Paneles funcionales, con deuda de estado compartido y tamaño |
| Tecnologías | Angular 22.2.0 instalado, TypeScript 6.0.3, Bootstrap 5.3.8; Boot 4.1.1, Java 21 | Se conserva el stack acordado |
| SQL Server | 17.0.1000.7, Express; 35 tablas de negocio más historial Flyway y `sysdiagrams` | Esquema real examinado; no se hallaron tablas de clientes/web descartada |
| Flyway | V1–V20 exitosas; 20 checksums coinciden con los archivos locales | Comparación de lectura propia; no se ejecutó `flyway validate` |
| Pruebas backend ejecutadas | 221/221, sin fallos ni errores; 28 clases sin `@SpringBootTest` | No equivale a validar integración/concurrencia SQL |
| Pruebas frontend ejecutadas | 190/190, 32 archivos | No equivalen a pruebas visuales en dispositivos |
| Build Angular de producción | Error: `login.scss` 12,43 kB frente a máximo 8 kB | Bloquea la compilación de entrega |
| Seguridad | MFA robusto en su diseño; C01 reproducido con las clases reales | Requiere corrección antes de entrega |

La fotografía de datos incluía 64 atenciones, 46 pedidos, 100 detalles, 12 cobros, 12 pagos, 12 boletas, 4 sesiones de caja, 42 turnos, 51 productos, 52 insumos y 8 compras. No constituye una carga de rendimiento representativa.

En las comprobaciones de integridad consultadas dieron **cero**: cajas abiertas en turnos cerrados, atenciones abiertas en turnos cerrados, mesas ocupadas sin atención, mesas libres con atención abierta, usuarios activos vinculados a empleados inactivos, detalles padre/hijo de pedidos diferentes, productos repetidos en varias secciones de una misma carta, diferencias entre cobros y medios, diferencias entre pagos y aplicaciones, y cobros sin boleta. Tampoco se encontraron FK/CHECK deshabilitados o no confiables. Esto describe la fotografía consultada; no descarta las carreras identificadas.

### Criterio de certeza

- **Reproducido:** resultado obtenido por una comprobación ejecutada, sin alterar el sistema de negocio; por ejemplo C01 e I01.
- **Confirmado por código/esquema:** la ruta o restricción existe y permite explicar el fallo sin ejecutar escrituras reales; por ejemplo C02, C04 e I03.
- **Riesgo de concurrencia/reintento:** se documentan los pasos y la protección ausente, pero no se generó el incidente en la base real; C03, C05–C08.
- **Estimación:** rendimiento, escalabilidad y parte de UX derivan del código. No se midieron planes de ejecución, latencia con carga ni renderizado en teléfonos/tablets reales.

## 3. Fortalezas

- **Arquitectura proporcionada:** Angular consume API REST/WebSocket; no se conecta a SQL Server. Los controladores suelen delegar en servicios de dominio y no concentran todo el negocio.
- **Validación real en backend:** los controles de propiedad de atención, caja propia, rol administrativo, autoasignación temporal y anulación durante preparación existen en servidor. Ocultar botones no es la única defensa.
- **Cobros bien protegidos:** bloqueo de usuario/atención, importes calculados en servidor, clave de operación con comprobación de contenido, varios medios, unidades completas y liberación de mesa al saldar dentro de la transacción. La boleta conserva una copia histórica del consumo.
- **MFA bien planteado:** primer factor sin JWT; desafío opaco de cinco minutos; TOTP con prevención de reutilización; AES-256-GCM con clave separada; recuperación con hashes y consumo único; intentos/bloqueos y revocación por versión.
- **Cocina coherente con las decisiones vigentes:** responsable, bloqueo de preparación ajena, adicionales en la misma atención, checks opcionales, confirmación explícita y excepción de bebidas hasta terminar el envío. El reloj comparte el primer envío con Mesero.
- **Persistencia controlada:** Flyway y `ddl-auto=validate`; DTOs en los contratos; OSIV deshabilitado; varias asociaciones LAZY y consultas con `EntityGraph`.
- **Tiempo real sencillo:** eventos tras commit e invalidaciones sin datos de consumo/cliente dentro del mensaje; el cliente obtiene datos mediante API autorizada. Una conexión raíz evita crear un socket por componente.
- **Imágenes cuidadas:** límites, validación del contenido real, normalización JPEG, claves opacas, comprobación de rutas y compensación de archivos ante rollback. El componente de foto tiene carga diferida y placeholder.
- **Base Angular aprovechable:** rutas diferidas, OnPush, signals/computed y servicios HTTP; ya existen componentes de diálogo, icono, foto, filtros, tabla, paginación y estado vacío.
- **Alcance descartado correctamente identificado:** la propuesta de web/clientes se marca descartada; no se encontró un módulo activo de clientes, delivery web o Google Sign-In. Google Authenticator se utiliza como aplicación TOTP.

## 4. Hallazgos críticos

### C01 — Un JWT puede cambiar de identidad al reutilizar un username

**Severidad:** CRÍTICO. **Módulo:** M01. **Certeza:** reproducido en memoria. **Dificultad:** Media. **Riesgo de modificar:** Alto.

**Archivos/evidencia:** [JwtService.java:29](../../backend/src/main/java/com/laramadita/backend/seguridad/service/JwtService.java#L29), líneas 37–40; B/seguridad/config/JwtAuthenticationFilter.java:53–64; B/seguridad/service/UsuarioDetailsService.java:44–48; B/usuarios/service/UsuarioService.java:73–79,87–127; B/usuarios/model/Usuario.java:90,125–128.

**Problema:** el JWT lleva como `sub` un username editable. Al autenticar se busca la cuenta que actualmente tenga ese nombre y se usan sus autoridades; solo se compara la versión MFA, que es un contador independiente por cuenta. Renombrar al propietario anterior invalida sus tokens contra esa cuenta, pero no impide que un token coincida con otra identidad que reutilice el nombre y tenga la misma versión.

**Reproducción:** con las clases reales `JwtService`, `UsuarioDetailsService`, `JwtAuthenticationFilter` y Nimbus, repositorio simulado, cuentas ficticias y clave efímera: cuenta A MESERO con versión 1 emite un token; A cambia de nombre; cuenta B ADMINISTRADOR toma el nombre anterior y activa MFA, también versión 1. El filtro acepta el token de A como B con `ROLE_ADMINISTRADOR`. No se modificó código del repositorio ni se usaron cuentas/claves reales.

**Impacto:** suplantación y posible escalación de privilegios sin superar el segundo factor de la nueva identidad, mientras el token anterior siga vigente. Requiere la reutilización administrativa del nombre; no cualquier token obtiene privilegios por sí solo.

**Recomendación:** vincular el token a un ID inmutable y comprobar ese vínculo al autenticar; invalidar el formato anterior y añadir el caso renombrar/reutilizar con roles distintos. El requisito de identidad estable es coherente con la definición de `sub` en [RFC 7519](https://www.rfc-editor.org/rfc/rfc7519#section-4.1.2). Conservar el resto del flujo MFA.

### C02 — El cliente puede introducir un producto arbitrario como entrada gratuita

**Severidad:** CRÍTICO. **Módulos:** M05/M07/M09. **Certeza:** confirmado por código. **Dificultad:** Media. **Riesgo de modificar:** Alto.

**Archivos/evidencia:** [PedidoService.java:311](../../backend/src/main/java/com/laramadita/backend/pedidos/service/PedidoService.java#L311), líneas 311–378; B/pedidos/api/dto/LineaPedidoRequest.java:7–12; B/caja/service/CajaService.java:219–228.

**Problema:** si llega `entradaProductoId`, el servidor solo exige que el producto esté disponible en la carta. Lo incorpora como hijo del principal a precio cero. No comprueba que el principal sea un menú compatible, que el hijo pertenezca a la sección de entradas correspondiente ni que ambos representen una combinación válida. El cálculo de Caja cobra las líneas principales.

**Evidencia del caso:** una petición de un usuario autorizado puede elegir una bebida como principal y otro plato disponible como supuesto hijo. Ambas llamadas a `exigirEnCarta` pasan y el segundo producto queda con `BigDecimal.ZERO`. No se ejecutó ese pedido en la base real.

**Impacto:** consumo enviado a Cocina que no se cobra. También faltan defensas semánticas para impedir pedir la fila que representa solo el precio del menú y para resolver un producto presente en varias secciones sin ambigüedad.

**Recomendación:** validar la combinación completa en servidor: sección/tipo del principal, entrada permitida, fila de precio no pedible y precio de menú válido. Conservar el snapshot de precios y las entradas legítimas a cero. Añadir pruebas de IDs cruzados y petición manipulada.

### C03 — Editar un insumo puede sobrescribir el stock confirmado por otra transacción

**Severidad:** CRÍTICO. **Módulos:** M03/M04. **Certeza:** riesgo de concurrencia con secuencia identificada. **Dificultad:** Media. **Riesgo de modificar:** Alto.

**Archivos/evidencia:** [InsumoService.java:67](../../backend/src/main/java/com/laramadita/backend/insumos/service/InsumoService.java#L67), líneas 67–91,138–140; B/insumos/model/Insumo.java:17–42,76–82; B/compras/service/CompraService.java:95–129; B/insumos/repository/InsumoRepository.java:143–145.

**Problema:** recepción bloquea el insumo, pero la edición ordinaria lo carga sin ese bloqueo. La entidad mezcla metadatos y stock y no tiene `@Version` ni `@DynamicUpdate`.

**Secuencia:** A lee stock 10 para editar nombre/mínimo; B recibe 5 con bloqueo y confirma stock 15; A termina y Hibernate actualiza la fila con el stock 10 que había leído. El bloqueo exclusivo de B no sirve si A leyó antes y después escribe una copia obsoleta. El comportamiento predeterminado de actualización de columnas y la alternativa optativa están descritos en [Hibernate DynamicUpdate](https://docs.hibernate.org/orm/7.1/javadocs/org/hibernate/annotations/DynamicUpdate.html).

**Impacto:** pérdida de existencias recibidas sin borrar el movimiento que documenta su ingreso.

**Recomendación:** coordinar todos los escritores del insumo con el mismo bloqueo y releer dentro de él; valorar versión optimista donde corresponda. `@DynamicUpdate` aislado reduce la sobrescritura incidental, pero no resuelve por sí solo las conversiones o reglas dependientes del stock. Probar edición/recepción concurrentes en una base aislada.

### C04 — Cambiar unidades reescribe historia y redondea cantidades/costos

**Severidad:** CRÍTICO. **Módulos:** M03/M04. **Certeza:** confirmado por código; aritmética contrastada en memoria. **Dificultad:** Media. **Riesgo de modificar:** Alto.

**Archivos/evidencia:** [InsumoRepository.java:97](../../backend/src/main/java/com/laramadita/backend/insumos/repository/InsumoRepository.java#L97), líneas 97–141; B/insumos/service/InsumoService.java:73–88,172–180; B/insumos/model/Insumo.java:64–73.

**Problema:** una edición de unidad actualiza todas las recetas, detalles de compra, recepciones y movimientos asociados. Redondea cantidades a tres decimales y costos a cuatro; la unidad original de cada documento deja de conservarse como tal.

**Evidencia:** 1 kg a costo unitario 11,2345 tiene importe matemático 11,2345. Convertido a 1 000 g, el costo redondeado queda 0,0112 y el importe recalculado es 11,2000. El importe histórico ya no es equivalente. La comprobación de cantidad mínima evita algunos ceros, pero no garantiza reversibilidad ni conservación de importes.

**Impacto:** modificación retrospectiva de compras y trazabilidad de stock/costos. Convertir y volver a convertir puede acumular pérdida de precisión.

**Recomendación:** para esta versión, impedir cambiar unidad cuando exista historial que deba conservarse. Si el equipo necesita conversión posterior, diseñar unidad base y snapshot documental explícitos, con pruebas de precisión y trazabilidad. No volver a modificar documentos históricos mediante una edición general del maestro.

### C05 — Repetir una recepción parcial puede ingresar stock dos veces

**Severidad:** CRÍTICO. **Módulos:** M03/M04. **Certeza:** riesgo de reintento confirmado por contrato. **Dificultad:** Media. **Riesgo de modificar:** Alto.

**Archivos/evidencia:** [CompraService.java:95](../../backend/src/main/java/com/laramadita/backend/compras/service/CompraService.java#L95), líneas 95–129; B/compras/api/dto/RecepcionRequest.java:7–8; B/compras/model/CompraDetalle.java:78–88; F/inventario/compras.service.ts:43–46; F/paneles/supervision/compras/supervision-compras.ts:480–505.

**Problema:** no hay clave de operación para identificar el mismo acto físico de recepción. El bloqueo de compra evita sobrepasar la cantidad pendiente entre transacciones, pero una segunda petición idéntica todavía puede caber en ese pendiente.

**Secuencia:** compra de 10 unidades; recepción de 3 confirma; se pierde la respuesta; el usuario reintenta 3. La segunda petición deja recibido 6 y aumenta nuevamente el stock, aunque físicamente llegaron 3. No requiere que ambas peticiones sean simultáneas.

**Impacto:** inventario y movimientos duplicados. Una recepción total repetida suele rechazarse; eso no protege la parcial.

**Recomendación:** identidad única del intento, persistida y asociada a su contenido; al repetir devolver la recepción existente y rechazar reutilización con otro contenido. Reutilizar el criterio ya aplicado al cobro, adaptado a este dominio, sin crear una infraestructura genérica de eventos.

### C06 — Un movimiento de caja puede duplicarse tras un error de respuesta o recarga

**Severidad:** CRÍTICO. **Módulos:** M09/M10. **Certeza:** riesgo de reintento confirmado en frontend/backend. **Dificultad:** Media. **Riesgo de modificar:** Alto.

**Archivos/evidencia:** [CajaService.java:109](../../backend/src/main/java/com/laramadita/backend/caja/service/CajaService.java#L109), líneas 109–116; B/caja/api/CajaRequest.java:18–19; F/paneles/caja/datos/caja.service.ts:212–228; F/paneles/caja/caja-inicio/caja-inicio.ts:381–413.

**Problema:** ingresos/egresos no llevan clave idempotente. Además, `operar()` encadena POST y GET de recarga como una única operación: si el POST confirmó y falla el GET, el formulario recibe error y permite repetir el movimiento ya registrado.

**Impacto:** fondo esperado y diferencia de cierre incorrectos. La protección existente contra doble clic solo controla la petición en curso; no identifica un reintento posterior.

**Recomendación:** hacer idempotentes los movimientos y distinguir «operación confirmada, actualización de pantalla pendiente» de «no confirmada». Mantener la clave hasta obtener un resultado definitivo. No extender este diagnóstico al cobro: ese flujo sí conserva una clave y devuelve la misma boleta.

### C07 — Apertura/cierre de turno no comparten exclusión con nuevas operaciones

**Severidad:** CRÍTICO. **Módulos:** M02/M06/M09. **Certeza:** riesgo de concurrencia y cierre compensatorio confirmado por código. **Dificultad:** Alta. **Riesgo de modificar:** Alto.

**Archivos/evidencia:** [TurnoService.java:125](../../backend/src/main/java/com/laramadita/backend/turnos/service/TurnoService.java#L125), líneas 125–164,332–339; B/turnos/repository/TurnoRepository.java:15–30; B/caja/service/CajaService.java:88–94; B/pedidos/service/PedidoService.java:91–109; B/pedidos/model/Atencion.java:177–182; SQL/V1__estructura_inicial.sql:983–985; SQL/V9__zonas_capacidad_y_turnos.sql:99–104.

**Problema:** comprobar que no existe un turno global y luego insertarlo no es atómico. Los índices únicos limitan por unidad, por lo que aperturas simultáneas de Restaurante/Pollería pueden superar la regla global que usa el servicio. Cerrar tampoco bloquea el turno frente a la creación de otra caja/atención: comprobar pendientes no evita una inserción posterior antes del commit.

**Consecuencia adicional:** `liberarSalonesDeTurnosCerrados()` cierra atenciones de un turno ya cerrado llamando a un método que no verifica saldo ni consumo. Una carrera puede convertirse después en cierre y liberación de una mesa con consumo pendiente. La fotografía SQL no mostraba ese estado; el riesgo proviene de las intercalaciones permitidas.

**Recomendación:** exclusión común para apertura global y para cerrar frente a crear operaciones del turno; releer y validar bajo esa exclusión. Precisar las operaciones permitidas en EN_CIERRE sin inventar reglas nuevas. La reparación de inconsistencias no debe cerrar consumo pendiente silenciosamente. Añadir pruebas concurrentes con dos conexiones reales aisladas.

### C08 — Cancelar o editar compra compite sin protección común con recibirla

**Severidad:** CRÍTICO. **Módulos:** M03/M04. **Certeza:** riesgo de concurrencia con secuencia identificada. **Dificultad:** Media. **Riesgo de modificar:** Alto.

**Archivos/evidencia:** [CompraService.java:80](../../backend/src/main/java/com/laramadita/backend/compras/service/CompraService.java#L80), líneas 80–129; B/compras/model/Compra.java:28–65,98–128.

**Problema:** editar/cancelar buscan una compra sin el bloqueo que sí toma recepción. `Compra` tampoco tiene control de versión ni actualización dinámica.

**Secuencia:** A lee PENDIENTE sin recepción para cancelar; B bloquea, recibe, aumenta stock y confirma RECIBIDA; A guarda su cancelación basada en la lectura anterior. Puede dejar cabecera CANCELADA y fecha de recepción obsoleta mientras permanecen los detalles recibidos y el ingreso de stock. Editar la colección con `orphanRemoval` en ese intervalo también puede generar conflictos de FK.

**Impacto:** compra con estado/historia incompatible con su recepción y existencias. La validación de estado es correcta si se ejecuta sobre datos vigentes, pero aquí no se asegura esa vigencia.

**Recomendación:** usar el mismo bloqueo de compra en recibir, editar y cancelar; validar después de adquirirlo y mantener un orden de bloqueo consistente con los insumos. Cubrir cancelar/recibir y editar/recibir con pruebas concurrentes.

### C09 — Hay dependencias con avisos de seguridad aplicables al entorno

**Severidad:** CRÍTICO. **Módulos:** transversal/desarrollo/tiempo real. **Certeza:** versiones instaladas y avisos oficiales contrastados; no se explotaron. **Dificultad:** Media. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [package-lock.json](../../frontend/package-lock.json); backend/pom.xml y resolución local del BOM: Tomcat 11.0.24; frontend/node_modules/@angular/build/node_modules/vite/dist/node/chunks/node.js:24527 registra el middleware del editor. Estas últimas rutas son dependencias instaladas, no código propio versionado.

**Problema e impacto:**

- El Tomcat embebido 11.0.24 está en el rango afectado por avisos de denegación de servicio de WebSocket, incluidos CVE-2026-77791 y CVE-2026-79677, corregidos en 11.0.26. La aplicación sí usa WebSocket; no se demostró una caída concreta. Véase [seguridad oficial de Tomcat 11](https://tomcat.apache.org/security-11).
- Vite 8.3.0/8.3.1 incorpora `launch-editor` 2.14.1, afectado por una inyección de comandos en Windows bajo las condiciones del middleware de desarrollo. El proyecto se desarrolla en Windows. La corrección figura en `launch-editor` 2.14.2 y Vite 8.3.3. Véase [aviso oficial GHSA-587h-7wmj-h5pm](https://github.com/vitejs/launch-editor/security/advisories/GHSA-587h-7wmj-h5pm). Afecta al servidor de desarrollo, no a los archivos estáticos compilados por sí solos.

`npm audit` informó ocho paquetes afectados (6 high, 1 moderate, 1 low); ese total no equivale a ocho vulnerabilidades explotables en producción. Los avisos SSR de Angular no se atribuyen a esta SPA sin SSR, ni los usos específicos de Undici/Zod al navegador sin una ruta de aplicación demostrada.

**Recomendación:** actualizar de forma compatible las dependencias afectadas y validar los flujos; conservar las tecnologías oficiales. Acordar cualquier ajuste necesario de la versión gestionada por Boot. Publicar el build estático, sin utilizar el servidor de desarrollo como despliegue. No ejecutar un `audit fix` indiscriminado ni cambiar el framework como parte de esta auditoría.

### C10 — Datos y alertas de Mesero sobreviven al cambio de usuario

**Severidad:** CRÍTICO. **Módulos:** M01/M06/M07/M08. **Certeza:** confirmado por ciclo de vida y enlaces de plantilla; sin prueba visual de navegador. **Dificultad:** Media. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [mesero.salon.ts:47](../../frontend/src/app/paneles/mesero/datos/mesero.salon.ts#L47), líneas 47–102; F/paneles/mesero/datos/mesero.alertas.ts:21–43; F/auth/auth.service.ts:78–87; F/paneles/mesero/pedidos/mesero-pedidos.ts:49–69,98–103.

**Problema:** `MeseroSalon` y `MeseroAlertas` son servicios raíz. Logout elimina token/usuario, pero no sus listas, colas, borradores o alertas. El siguiente usuario de la misma SPA puede ver las alertas anteriores, que contienen plato, mesa y cliente; los pedidos viejos también alimentan la vista mientras llega la nueva carga o si esta falla.

**Impacto:** exposición entre identidades en equipos compartidos y posible aplicación tardía de trabajo pendiente bajo otra sesión. No es un IDOR de la API: esta sí comprueba propiedad; el defecto está en el estado cliente que ya conserva datos autorizados para la sesión anterior.

**Recomendación:** invalidar estado y trabajo pendiente al cambiar la identidad, ignorar respuestas de la sesión anterior y asociar alertas a la identidad/turno apropiados. Caja ya contiene un patrón de limpieza por identidad en F/paneles/caja/datos/caja.service.ts:103–125 que puede servir de referencia sin copiar todo el servicio.

## 5. Hallazgos importantes

### I01 — El build de producción no cumple sus propios budgets

**Severidad:** IMPORTANTE. **Módulo:** frontend/M01. **Dificultad:** Baja. **Riesgo de modificar:** Bajo.

**Archivos/evidencia:** [angular.json:39](../../frontend/angular.json#L39), líneas 39–48; F/auth/login/login.scss; F/core/layout/panel-layout/panel-layout.scss; F/paneles/admin/analitica/admin-layout.scss. La ejecución real de `npm.cmd run build` termina con código 1: `login.scss` genera 12,43 kB frente a un máximo de 8 kB, excedido en 4,43 kB. Los estilos de `panel-layout` (7,17 kB) y `admin-layout` (5,97 kB) superan la advertencia de 4 kB. El bundle inicial alcanza 609,80 kB frente a advertencia de 600 kB.

**Problema/impacto:** las pruebas pasan, pero no se puede producir el artefacto de entrega con la configuración oficial actual. El build no está «solo con advertencias».

**Recomendación:** revisar primero reglas repetidas y distribución de estilos del login; después establecer budgets deliberados y verificarlos en producción. No ocultar el error aumentando límites sin examinar qué se incluye. La decisión puede ser pequeña, pero debe dejar un build reproducible y registrar los tamaños finales.

### I02 — Funciones temporales y permisos REST no forman un contrato coherente

**Severidad:** IMPORTANTE. **Módulos:** M01/M02 y paneles operativos. **Dificultad:** Media. **Riesgo de modificar:** Alto.

**Archivos/evidencia:** [UsuarioDetailsService.java:25](../../backend/src/main/java/com/laramadita/backend/seguridad/service/UsuarioDetailsService.java#L25), líneas 25–33,44–48; B/pedidos/api/PedidoController.java:27; B/productos/api/CartaController.java:27–28; B/turnos/api/TurnoController.java:31–32; B/zonas/api/ZonaController.java; F/core/guards/rol.guard.ts:22–35; F/auth/paneles.ts.

**Problema:** el frontend admite el panel por `funcionActual`, pero Spring solo construye una autoridad con el rol permanente. Cocina/Caja consultan además la función en servicios, mientras Pedidos/Carta/Zonas y varias operaciones de Supervisor dependen únicamente de `hasAnyRole` permanente. Un CAJA asignado temporalmente a MESERO puede abrir el panel y recibir 403 al pedir sus datos. Un supervisor temporal presenta el mismo desacople. La lista OPERATIVO de Turnos incluso omite CAJA.

**Impacto:** una asignación válida no asegura un panel utilizable; autorización duplicada y difícil de mantener. No se identificó aquí una concesión de administración permanente al Supervisor.

**Recomendación:** una política backend explícita de permisos operativos efectivos, que mantenga separados rol permanente, función de turno y gestión de usuarios. Probar la matriz de roles y funciones contra endpoints reales, no solo guards.

### I03 — Un índice antiguo impide una caja abierta por cada cajero

**Severidad:** IMPORTANTE. **Módulos:** M09/M10/SQL. **Dificultad:** Baja. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [V1__estructura_inicial.sql:992](../../backend/src/main/resources/db/migration/V1__estructura_inicial.sql#L992), líneas 992–994; SQL/V18__caja_cobros_y_boletas.sql:3–4; B/caja/service/CajaService.java:88–94. Consulta de `sys.indexes`: ambos índices siguen presentes en la base examinada.

**Problema:** `UX_caja_abierta_turno` exige una sola sesión sin cierre por turno; V18 agrega unicidad por usuario abierto, pero no retira la restricción anterior. El segundo cajero del mismo turno choca con SQL aunque sea otra identidad y el servicio permita su sesión propia.

**Impacto:** contradice la regla documentada de sesiones individuales simultáneas; no es un problema hipotético de una migración nunca ejecutada.

**Recomendación:** corregir mediante una migración futura, conservando unicidad de caja abierta por usuario y validación de turno. Antes de numerarla, actualizar `develop` según AGENTS. No editar V1/V18 ni ejecutar ahora la corrección. Validar dos cajeros y el cierre de turno con ambas cajas.

### I04 — La elegibilidad vigente del catálogo no se revalida completa al operar

**Severidad:** IMPORTANTE. **Módulos:** M03/M04/M05/M07. **Dificultad:** Media. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [PedidoService.java:368](../../backend/src/main/java/com/laramadita/backend/pedidos/service/PedidoService.java#L368), líneas 368–378; B/productos/service/ProductoService.java:87–94; B/insumos/service/InsumoService.java:102–115; B/insumos/repository/InsumoRepository.java:28–35; B/compras/service/CompraService.java:115–116.

**Problema:** al pedir se comprueba pertenencia a carta y AGOTADO, pero no `producto.activo` ni compatibilidad de ámbito actual. Una carta ya persistida puede contener un producto luego inactivado o cambiado de ámbito. La limpieza de un GET de Carta no sustituye la validación de escritura. En compras, la detección de pendientes para inactivar un insumo solo contempla compras PENDIENTE; una compra parcialmente recibida puede conservar saldo de un insumo inactivado y recepción no comprueba su actividad.

**Impacto:** cartas obsoletas aceptadas por API y existencias que ingresan a insumos ocultos del listado operativo.

**Recomendación:** comprobar elegibilidad al confirmar cada operación, con una política de negocio compartida y mensajes precisos. Acordar el tratamiento de compras parciales antes de permitir inactivación. No deducir automáticamente AGOTADO del stock de ingredientes mientras M04 no implemente ese flujo.

### I05 — Cambios relevantes de Carta no notifican a Mesero

**Severidad:** IMPORTANTE. **Módulos:** M05/M07/tiempo real. **Dificultad:** Baja. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [CartaService.java:115](../../backend/src/main/java/com/laramadita/backend/productos/service/CartaService.java#L115); B/productos/imagenes/ImagenProductoService.java:29–37; B/pedidos/tiemporeal/PedidosSocket.java:37–40; F/paneles/mesero/datos/mesero.salon.ts:69–73.

**Problema:** el evento de catálogo se publica por las imágenes, pero los cambios de disponibilidad, vigencia, detalle y producto no siguen el mismo contrato. Mesero recarga carta al recibir ese evento o reconectar, no ante cada cambio del Supervisor.

**Impacto:** disponibilidad/precios desactualizados durante la atención. El backend rechaza AGOTADO, pero el usuario descubre tarde el rechazo; cambiar precios puede alterar lo esperado para el nuevo pedido.

**Recomendación:** invalidación de catálogo tras commit para las escrituras que lo afecten, identificando ámbito si aporta utilidad. Reutilizar el canal existente y comprobar dos navegadores; no sustituirlo por recargas manuales ni polling continuo de catálogo.

### I06 — Las lecturas operativas crecen con consultas por atención/cobro

**Severidad:** IMPORTANTE. **Módulos:** M01/M06/M07/M09. **Dificultad:** Media. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [PedidoService.java:116](../../backend/src/main/java/com/laramadita/backend/pedidos/service/PedidoService.java#L116), líneas 116–125,304–308; B/caja/service/CajaService.java:65–85,219–240; B/usuarios/model/Usuario.java:38–44; B/empleados/model/Empleado.java:34.

**Problema:** listar atenciones llama a otra consulta de pedidos por cada atención; la cuenta de Caja vuelve a consultar pedidos y el mapeo de cobros consulta medios/aplicaciones por registro. Usuario y Empleado contienen asociaciones EAGER que pueden agregar cargas en autenticaciones repetidas.

**Impacto:** patrón N+1 y consultas repetidas en pantallas que además se refrescan por eventos. No se cuantificó la latencia ni el número total SQL de una petición real.

**Recomendación:** medir el recorrido concreto y cargar por lotes los IDs necesarios o usar proyecciones para esos listados. No cambiar todas las relaciones a LAZY ni agregar `EntityGraph` indiscriminadamente: hay grafos y DTOs ya correctos que deben conservarse.

### I07 — BI transporta y recalcula demasiado detalle histórico

**Severidad:** IMPORTANTE. **Módulos:** M11/M12. **Dificultad:** Media. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [AnaliticaService.java:23](../../backend/src/main/java/com/laramadita/backend/reportes/service/AnaliticaService.java#L23), líneas 23–40,80–118,154; F/paneles/admin/analitica/admin-datos.ts:61–76; F/paneles/admin/reportes/admin-reportes.ts:70–93.

**Problema:** la respuesta reúne ventas detalladas, líneas, pagos, cajas, movimientos y ocupaciones del rango y comparación anterior. Permite hasta 366 días; el navegador vuelve a recorrer ventas por día, franja y ranking. Las subconsultas de consumo/pagado agregan historia sin su propio filtro temporal; hace falta comprobar el plan antes de afirmar cuánto escanean realmente.

**Impacto:** el tamaño JSON, memoria y trabajo de CPU crecen con las transacciones consultadas. La separación visual por pestañas no evita recibir todo el detalle.

**Recomendación:** agregaciones SQL/proyecciones para gráficos y KPI; detalle paginado cuando el usuario lo solicita. Mantener exactamente los criterios contables actuales y contrastar resultados con las mismas ventas antes/después. No añadir otro motor BI, IA o caché distribuida.

### I08 — Cada invalidación provoca recargas amplias y puede acumular lecturas

**Severidad:** IMPORTANTE. **Módulos:** M06–M10/WebSocket/frontend. **Dificultad:** Media. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [mesero.salon.ts:74](../../frontend/src/app/paneles/mesero/datos/mesero.salon.ts#L74), líneas 74–93; F/paneles/cocina/cocina-inicio/cocina-inicio.ts:119–148; F/paneles/caja/datos/caja.service.ts:103–125; B/pedidos/tiemporeal/PedidosSocket.java:27–40; F/pedidos/pedidos-tiempo-real.ts.

**Problema:** el servidor invalida globalmente; Mesero recarga atenciones y mesas en una cola `concatMap`, Cocina recarga tablero, y servicios raíz siguen escuchando después de visitar el panel. Una ráfaga puede dejar varias lecturas completas en espera, incluidas invalidaciones de operaciones propias. La conexión inicial también dispara actualización, además de la carga de pantalla.

**Impacto:** trabajo repetido y demora para alcanzar el último estado. No se encontraron sockets duplicados por componente; el defecto no debe describirse como una fuga de conexiones demostrada.

**Recomendación:** agrupar invalidaciones cercanas, mantener solo la lectura pendiente necesaria y activar recargas según identidad/panel. Preservar el orden y confirmación de las escrituras de Mesero; cancelar alegremente su cola de escritura sería una regresión. Eventos algo más específicos pueden bastar.

### I09 — Listados completos y un historial truncado sin navegación real

**Severidad:** IMPORTANTE. **Módulos:** M01/M03/M04/M05. **Dificultad:** Media. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [InventarioConsultaService.java:20](../../backend/src/main/java/com/laramadita/backend/inventario/service/InventarioConsultaService.java#L20), líneas 20–23; B/compras/service/CompraService.java:55–59; B/productos/service/ProductoService.java:40–52; F/shared/ui/paginacion/paginacion.ts.

**Problema:** compras y varios catálogos cargan listas completas, a veces con relaciones, y paginan solo arrays en cliente. Movimientos de inventario limita a los primeros 200 mediante `PageRequest.of(0, 200)`, pero no expone una página/cursor para recuperar la historia anterior.

**Impacto:** crecimiento de payload y falsa expectativa de que la paginación visual permite recorrer todo el historial; no permite hacerlo más allá del límite recibido.

**Recomendación:** paginar historias de compras/movimientos con orden estable y filtros en servidor. Mantener completos los catálogos pequeños que lo requieran para seleccionar productos, preferiblemente con DTO ligero. No imponer paginación a todas las APIs sin valorar su uso.

### I10 — Una respuesta antigua puede reemplazar el resultado de búsqueda más reciente

**Severidad:** IMPORTANTE. **Módulo:** M04/frontend. **Dificultad:** Baja. **Riesgo de modificar:** Bajo.

**Archivos/evidencia:** [supervision-inventario.ts:253](../../frontend/src/app/paneles/supervision/inventario/supervision-inventario.ts#L253), líneas 253–276,296–300,667–668; F/inventario/insumos.service.ts:20–28.

**Problema:** se lanza una suscripción por cambio de búsqueda sin debounce ni cancelación/revisión. El servicio guarda cada respuesta en la misma señal raíz. La respuesta de una búsqueda anterior puede llegar después y sobrescribir la nueva; cambiar vista puede recargar además el listado sin el filtro esperado.

**Impacto:** resultados que no corresponden al texto visible y llamadas HTTP innecesarias. No requiere un servidor lento de forma permanente: basta reordenar dos respuestas.

**Recomendación:** canal de búsqueda con espera breve y `switchMap` o revisión de petición; separar resultados filtrados del catálogo compartido que usan otros formularios. Probar respuestas fuera de orden, sin añadir una capa de estado externa.

### I11 — Algunos errores se ocultan y una caída transitoria cierra la sesión válida

**Severidad:** IMPORTANTE. **Módulos:** M01/M03/M04/frontend. **Dificultad:** Media. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [auth.service.ts:65](../../frontend/src/app/auth/auth.service.ts#L65), líneas 65–74; F/core/layout/panel-layout/panel-layout.ts:74–77; F/paneles/supervision/compras/supervision-compras.ts:268–270; F/paneles/supervision/inventario/supervision-inventario.ts:261–263; F/inventario/compras.service.ts:36–46; F/inventario/insumos.service.ts:64–65.

**Problema:** cualquier error de `/auth/me`, incluidos red/500, borra la sesión; el layout lo consulta periódicamente. Otras cargas iniciales absorben errores sin estado visible y algunas mutaciones disparan una recarga en suscripción interna sin devolver su error al consumidor.

**Impacto:** pérdida de contexto ante un corte breve de LAN y pantallas vacías/antiguas interpretadas como datos correctos. También se confunde operación guardada con recarga fallida, especialmente grave en C06.

**Recomendación:** distinguir 401/403 de indisponibilidad, conservar estado confirmado con aviso de desactualización y permitir reintento. Componer observables de escritura/recarga con un contrato claro, sin ocultar el estado de la operación al componente. Reutilizar un patrón pequeño de carga/error/vacío.

### I12 — Endpoints de lectura ejecutan escrituras y reparaciones

**Severidad:** IMPORTANTE. **Módulos:** M02/M05. **Dificultad:** Media. **Riesgo de modificar:** Alto.

**Archivos/evidencia:** [CartaService.java:38](../../backend/src/main/java/com/laramadita/backend/productos/service/CartaService.java#L38), líneas 38–60; B/productos/model/Carta.java:55; B/turnos/service/TurnoService.java:106–123,332–339.

**Problema:** consultar cartas puede retirar detalles incompatibles y hacer flush; consultar turno/personal puede abrir turnos por horario y ejecutar limpieza de atenciones. Un consumidor que cree estar leyendo puede cambiar negocio, sin una intención de escritura explícita.

**Impacto:** efectos laterales difíciles de atribuir, consultas con bloqueos inesperados y riesgo al ejecutar verificaciones supuestamente inocuas. La apertura automática está aprobada: el problema es mezclarla con lecturas y limpieza peligrosa, no la funcionalidad por horario.

**Recomendación:** mover mantenimiento de carta al cambio que la invalida y apertura a los mecanismos programados/de arranque ya previstos. Hacer que GET devuelva estado; tratar reparaciones como operaciones controladas y trazables. Resolver primero C07 para evitar conservar una limpieza que cierre saldos pendientes.

### I13 — Precisión, tamaños y errores de entrada no coinciden en las tres capas

**Severidad:** IMPORTANTE. **Módulos:** transversal/M03/M04/M07. **Dificultad:** Media. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [CompraDetalleRequest.java](../../backend/src/main/java/com/laramadita/backend/compras/api/dto/CompraDetalleRequest.java); B/pedidos/api/dto/LineaPedidoRequest.java; B/shared/error/ApiExceptionHandler.java:104–108; DTOs de zonas/insumos y sus columnas SQL; F/paneles/mesero/pedido/mesero-pedido.ts:103–105.

**Problema:** cantidades SQL de tres decimales aceptan DTOs con mínimo 0,0001, y no hay `@Digits` equivalente a varias precisiones DECIMAL. Listas y cantidades/comensales carecen de límites operativos superiores coherentes; `@Valid` no obliga por sí solo a que cada elemento sea no nulo. Valores válidos para el DTO pueden redondearse o fallar tarde en SQL. Errores de conversión de algunos parámetros caen en la respuesta genérica 500.

**Impacto:** discrepancias de importe/cantidad, errores poco comprensibles y asignaciones de arrays/listas muy grandes. No se demostró una denegación de servicio con esos límites.

**Recomendación:** definir límites con el equipo, alinear escala/precisión y validar elementos, rangos y longitudes en backend y formularios; mantener CHECK/FK como defensa final. Responder 400 por formato/tipo incorrectos sin exponer SQL. No usar pruebas que solo copien cada anotación: cubrir bordes de redondeo e importes reales.

### I14 — La integración SQL no está aislada y faltan pruebas de carreras relevantes

**Severidad:** IMPORTANTE. **Módulos:** pruebas/M01–M10. **Dificultad:** Media. **Riesgo de modificar:** Bajo.

**Archivos/evidencia:** [PedidoSqlServerTest.java](../../backend/src/test/java/com/laramadita/backend/pedidos/service/PedidoSqlServerTest.java); backend/src/test/java/com/laramadita/backend/caja/CajaSqlServerTest.java; pruebas SQL de MFA/imágenes, BackendApplicationTests y PedidosSocketTest. No se encontró un perfil de prueba SQL separado ni pruebas con barreras/dos hilos para las carreras descritas.

**Problema:** `@SpringBootTest` carga la aplicación con configuración SQL del entorno. El rollback de un test no deshace necesariamente Flyway, runners o tareas de arranque. La cobertura existente prueba muchos flujos secuenciales, pero no username reutilizado, edición/recepción, recepción/cancelación ni cierre/nueva caja simultáneos.

**Impacto:** ejecutar toda la suite puede tocar datos de desarrollo y una suite verde no garantiza integridad concurrente. Por esa razón la auditoría excluyó las clases que arrancan contexto.

**Recomendación:** base SQL Server desechable y explícita para integración, datos de prueba propios y runners/tareas controlados. Añadir solo casos de regresión de los riesgos encontrados y una verificación mínima de build/permisos. No perseguir 100 % de cobertura ni sustituir SQL Server por una base con otra semántica de bloqueos.

### I15 — Un script de prueba puede liberar todas las mesas sin cobrar

**Severidad:** IMPORTANTE. **Módulos:** M06/M09/operación. **Dificultad:** Baja. **Riesgo de modificar:** Bajo.

**Archivos/evidencia:** [liberar-mesas-prueba.sql:1](../../database/seeds/liberar-mesas-prueba.sql#L1), líneas 1–15.

**Problema:** conserva un comentario de cuando Caja no estaba implementada y ejecuta UPDATE generales sobre atenciones/mesas abiertas, sin identificar datos de prueba ni comprobar saldo. El flujo actual sí cobra y libera transaccionalmente.

**Impacto:** si alguien usa ese auxiliar como solución de soporte, puede cerrar consumos pendientes de toda la operación. No está invocado automáticamente por la aplicación y **no se ejecutó** en la auditoría; por eso se clasifica como riesgo operativo importante, no como incidente ocurrido.

**Recomendación:** retirar su recomendación de uso operativo y, en una corrección futura revisada, restringirlo a una base de pruebas inequívoca o conservarlo solo como antecedente no ejecutable. No sustituir pagos por este script ni borrar datos históricos.

### I16 — Documentación de entrega desactualizada y operación final sin evidencia suficiente

**Severidad:** IMPORTANTE. **Módulos:** documentación/configuración/despliegue. **Dificultad:** Media. **Riesgo de modificar:** Bajo.

**Archivos/evidencia:** [panel-mesero.md:142](../../docs/manuales/panel-mesero.md#L142), líneas 142–147; docs/manuales/panel-cocina.md:82–86; docs/manuales/manual-configuracion-equipo.md:473–477; docs/manuales/autenticacion-2fa.md:114; backend/src/main/resources/application.properties; frontend/proxy.conf.js; frontend/src/environments/.

**Problema:** quedan pendientes de Caja que ya existen, referencias a V1 como migración actual y una validación de build que no coincide con el error actual. La configuración de desarrollo y las variables están documentadas, pero no se acreditó un procedimiento de entrega completo probado: publicación estática/proxy y rutas SPA, HTTPS/WSS en LAN, arranque como servicio y restauración conjunta de SQL, imágenes y clave MFA.

**Impacto:** el equipo puede seguir instrucciones incompatibles con el estado real o perder recuperación tras cambiar de PC. El usuario SQL local consultado pertenece a `db_owner`; es práctico para Flyway, pero un despliegue debe justificar ese alcance o separar migración de ejecución. No prueba por sí mismo una intrusión.

**Recomendación:** actualizar la guía vigente distinguiendo historia de estado actual; documentar y ensayar instalación/restauración con secretos externos. Verificar transporte protegido antes de exponer credenciales/TOTP/JWT en la LAN. No afirmar que existen fallos de TLS/backups en un despliegue que no fue inspeccionado; falta la evidencia de entrega, no una prueba de incidente.

### I17 — Contratos de dominio dependen de carpetas de una vista concreta

**Severidad:** IMPORTANTE. **Módulos:** frontend/M02–M07. **Dificultad:** Media. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [cartas.service.ts:6](../../frontend/src/app/carta/cartas.service.ts#L6); F/paneles/supervision/datos/supervision.models.ts; F/paneles/mesero/datos/mesero.salon.ts; F/paneles/supervision/inventario/supervision-inventario.ts; F/paneles/supervision/compras/supervision-compras.ts.

**Problema:** servicios de catálogo/turnos/insumos y Mesero importan modelos o utilidades desde `paneles/supervision`, incluso archivos con nombres Demo. MeseroSalon concentra unas 826 líneas de cola de escritura, sincronización, mapeo y estado; Inventario y Compras reúnen varios subflujos en componentes/templates grandes (678/683 y 592/643 líneas respectivamente).

**Impacto:** modificar una pantalla obliga a conocer contratos usados por otros paneles; aumenta el coste de corregir C10/I10 sin regresiones. El tamaño por sí solo no es el defecto: lo es mezclar responsabilidades con ciclos de vida y consumidores distintos.

**Recomendación:** mover contratos de dominio estables fuera de vistas y separar selectivamente cola/sincronización de presentación. Extraer subformularios solo donde tengan estado y validación propios. Evitar una reestructuración general de carpetas o cambiar nombres de todas las clases en una sola PR.

### I18 — KPI con definiciones distintas entre código y reglas actuales

**Severidad:** IMPORTANTE. **Módulos:** M04/M12. **Dificultad:** Baja. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [EstadoStock.java:11](../../backend/src/main/java/com/laramadita/backend/insumos/model/EstadoStock.java#L11), líneas 11–19; B/reportes/service/AnaliticaService.java:75; F/paneles/admin/analitica/hora-pico.ts:87–90; docs/manuales/propuesta-panel-administrador.md:32,47; regla de hora pico en AGENTS.md.

**Problema:** Inventario considera bajo `stock <= mínimo` y agotado cero; el KPI consulta `stock < mínimo`, dejando fuera el caso exactamente mínimo y el agotado con mínimo cero. Hora pico usa máximos para un día y promedios para varios; AGENTS define la franja con más mesas simultáneas, mientras el manual explica el promedio multidiario.

**Impacto:** dos pantallas pueden dar respuestas distintas usando los mismos datos. Parte de la discrepancia está documentada, por lo que no debe «corregirse» escogiendo un criterio de forma silenciosa.

**Recomendación:** precisar la definición y etiqueta de cada KPI conforme a la prioridad documental; confirmar el caso multidiario antes de implementar una interpretación diferente. Añadir ejemplos de stock igual al mínimo y días con picos distintos. Mantener separados «ventas de atenciones cerradas» y «recaudación por fecha de pago»: esa diferencia sí es intencional y está documentada.

### I19 — Zonas consideran mesas, pero no todo el trabajo para llevar ni el historial

**Severidad:** IMPORTANTE. **Módulos:** M02/M06/M08. **Dificultad:** Media. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [Zona.java:68](../../backend/src/main/java/com/laramadita/backend/zonas/model/Zona.java#L68), líneas 68–102; B/zonas/service/ZonaService.java:66–71; B/cocina/service/CocinaService.java:50; F/paneles/cocina/cocina-inicio/cocina-inicio.ts:44–52.

**Problema:** el control de uso se basa en mesas ocupadas. Una zona puede quedar inactiva con una atención para llevar ya afiliada; Cocina ofrece zonas activas y filtra por afiliación, dejando esa tarjeta fuera de las zonas seleccionables. Además, reducir/eliminar mesas o zona elimina físicamente elementos disponibles aunque hayan tenido historia; sus FK pueden impedir la operación.

**Impacto:** preparación para llevar oculta hasta intervenir sobre la zona y errores de integridad al reconfigurar espacios con historial. No se propone quitar las FK para permitir el borrado.

**Recomendación:** considerar atenciones activas afiliadas antes de inactivar; conservar entidades históricas y ajustar configuración mediante actividad/capacidad cuando corresponda. Validar el caso para llevar sin mesa y la reducción de una zona con atenciones pasadas.

### I20 — Inventario todavía no representa el consumo completo de la operación

**Severidad:** IMPORTANTE. **Módulo:** M04/alcance de entrega. **Dificultad:** Alta. **Riesgo de modificar:** Alto. La dificultad corresponde a completar el consumo; documentar la aceptación de un alcance parcial es una tarea menor.

**Archivos/evidencia:** [requisitos-sistema.md:1803](../../docs/requisitos/requisitos-sistema.md#L1803); B/inventario/model/InventarioMovimiento.java:77–88; SQL/V1__estructura_inicial.sql, índice `UX_inventario_salida_pedido`.

**Problema:** el flujo implementado aumenta stock al recibir compra; no se encontró una escritura de consumo por receta al preparar pedidos ni ajuste operativo equivalente. Los requisitos de implementación ya lo reconocen como pendiente. En SQL, los nueve movimientos de la fotografía eran entradas de compra; esto acompaña la lectura de código, no demuestra por sí solo la ausencia del flujo.

**Impacto:** se puede demostrar compras/recepciones/recetas, pero no presentar ese stock como existencias reales completas después de vender. Es una limitación de alcance documentada, no una regresión inventada ni una razón para agregar funciones descartadas.

**Recomendación:** cerrar expresamente el alcance aceptado antes de entrega; si M04 completo es obligatorio, implementar y probar el consumo aprobado en una tarea posterior. Revisar entonces el índice de salida: unicidad solo por detalle de pedido no admite varios insumos de una receta. No activar descuentos apresurados ni modificar el índice sin diseñar el movimiento por insumo y su idempotencia.

## 6. Mejoras

### M01 — Unificar los estados visuales que sí representan el mismo concepto

**Severidad:** MEJORA. **Módulos:** M06/M08/UI. **Dificultad:** Media. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [\_mesero.scss:1607](../../frontend/src/styles/_mesero.scss#L1607), líneas 1607–1609; frontend/src/styles/_cocina.scss:508–518,747–758; frontend/src/styles/_paneles.scss y docs/manuales/sistema-visual.md.

**Problema:** el plato listo se representa violeta en Mesero y verde en Cocina. Los grandes SCSS repiten colores, radios y superficies; algunos nombres de variables conservan «naranja» aunque un panel les asigne azul. No toda diferencia es un error: Por cobrar y Listo son estados distintos, y login puede conservar la identidad naranja.

**Impacto:** aumenta el esfuerzo de mantener una semántica visual y de cambiar estados sin inconsistencias.

**Recomendación:** un pequeño conjunto de tokens semánticos y variantes para nuevo/en proceso/listo/error, con texto e icono además del color. Mantener las superficies específicas de monitor de Cocina y el branding. No rediseñar todos los paneles para esta entrega.

### M02 — Completar el comportamiento de teclado y foco del diálogo compartido

**Severidad:** MEJORA. **Módulo:** UI transversal. **Dificultad:** Media. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [dialogo.ts:12](../../frontend/src/app/shared/ui/dialogo/dialogo.ts#L12), líneas 12–55.

**Problema:** incluye `role=dialog`, título y Escape, pero no contiene el foco, no lo restaura al disparador y no gestiona por sí mismo el fondo inactivo. El fondo y Escape emiten cerrar siempre. `conCierre` documenta solo la X, por lo que no debe interpretarse como un bloqueo de cierre durante guardado.

**Impacto:** navegación por teclado confusa y cierres accidentales si el consumidor no protege una operación en curso.

**Recomendación:** reforzar el componente existente con gestión de foco y una política explícita de cierre/guardado, respetando a sus consumidores. Probar teclado y un formulario con error. No crear otro modal paralelo ni extraer un componente para cada confirmación.

### M03 — Mejorar áreas táctiles pequeñas en el panel Mesero

**Severidad:** MEJORA. **Módulos:** M06/M07/mobile. **Dificultad:** Baja. **Riesgo de modificar:** Bajo.

**Archivos/evidencia:** [\_mesero.scss:1712](../../frontend/src/styles/_mesero.scss#L1712), líneas 1712–1725; también 1055–1056,1367–1368,1633.

**Problema:** los controles de cantidad son 28 × 28 px y hay acciones de 32 × 32 px. Varias acciones principales sí tienen tamaño cómodo; la debilidad se concentra en controles frecuentes durante el pedido.

**Impacto:** errores de toque en celular, especialmente con muchas líneas.

**Recomendación:** ampliar el área efectiva hacia 40–44 px donde el espacio lo permita, conservando el icono y la densidad útil. Verificar a 360/390 px con cantidades grandes y texto largo. Es una mejora localizada, no un incumplimiento medido con usuarios reales.

### M04 — Adaptar el modo fullscreen de Cocina a tablets intermedias

**Severidad:** MEJORA. **Módulo:** M08/responsive. **Dificultad:** Baja. **Riesgo de modificar:** Bajo.

**Archivos/evidencia:** [\_cocina.scss:690](../../frontend/src/styles/_cocina.scss#L690), líneas 690–700,843–864; modo normal con columnas automáticas en 235.

**Problema:** fullscreen impone cuatro columnas y dos filas; solo cambia a una columna bajo 575,98 px. Una tablet vertical de 768 px mantiene cuatro tarjetas estrechas. El tablero normal ya se adapta mejor mediante un ancho mínimo.

**Impacto:** riesgo de títulos truncados, controles apretados y menor lectura a distancia. Es una inferencia del CSS, pendiente de comprobación visual.

**Recomendación:** usar dos columnas en anchuras intermedias o un mínimo de tarjeta acorde al espacio, sin alterar los tres estados ni el contenido de tickets. Comprobar orientación y altura disponible con fullscreen real.

### M05 — Reutilizar solo pequeñas piezas visuales repetidas con comportamiento común

**Severidad:** MEJORA. **Módulo:** UI transversal. **Dificultad:** Media. **Riesgo de modificar:** Bajo.

**Archivos/evidencia:** [panel-layout.ts:135](../../frontend/src/app/core/layout/panel-layout/panel-layout.ts#L135); F/paneles/mesero/salon/mesero-salon.ts:61–94; F/paneles/cocina/cocina-inicio/cocina-inicio.ts:108; F/paneles/caja/caja-inicio/caja-inicio.ts:83; F/shared/ui/.

**Problema:** nombre/iniciales/avatar y ciertos estados de carga/error se reconstruyen en varios paneles, aunque ya hay buena base compartida para fotos, iconos, tablas y filtros.

**Impacto:** pequeños ajustes de accesibilidad y formato requieren varias correcciones.

**Recomendación:** helper puro de iniciales/nombre y, si el marcado coincide, un resumen pequeño de usuario; compartir carga/error/vacío donde repita estructura y comportamiento. Mantener botones/input Bootstrap sencillos y formularios de negocio específicos. Una tabla CRUD universal o un componente por botón añadirían más coste que beneficio.

### M06 — Revisar el peso de los estilos globales de todos los paneles

**Severidad:** MEJORA. **Módulo:** rendimiento frontend. **Dificultad:** Media. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [styles.scss:6](../../frontend/src/styles.scss#L6), importaciones de paneles; frontend/src/styles/_mesero.scss, _paneles.scss, _caja.scss y _cocina.scss. Build: estilos iniciales 331,44 kB sin comprimir.

**Problema:** las rutas son diferidas, pero reglas extensas de todos los roles forman parte de la hoja global. Tener lazy loading de TypeScript no difiere ese CSS.

**Impacto:** costo inicial innecesario para un usuario que usa un solo panel y mayor exposición a reglas cruzadas. No se atribuye todo el peso a código propio: Bootstrap también participa.

**Recomendación:** medir compresión y reglas usadas; trasladar después solo estilos exclusivos a su ámbito/carga cuando reduzca peso sin romper overlays o impresión. Conservar tokens y primitivas globales. Resolver I01 antes y comparar visualmente; no cambiar Bootstrap ni abordar una migración masiva de SCSS.

### M07 — Retirar candidatos sin consumidores solo después de revisar sus referencias

**Severidad:** MEJORA. **Módulos:** limpieza frontend/backend. **Dificultad:** Baja. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [supervision.demo.ts:20](../../frontend/src/app/paneles/supervision/datos/supervision.demo.ts#L20); F/shared/ui/bloque-grafico/bloque-grafico.ts:45; F/shared/ui/tarjeta-modulo/tarjeta-modulo.ts:105; F/paneles/supervision/carta/carta.vista.ts:80; métodos concretos inventariados en la sección 17.

**Problema:** quedan componentes, servicio demo y helpers sin referencias en el código y pruebas examinados. El comentario del demo todavía promete una sustitución futura por HTTP, que ya existe en los servicios reales.

**Impacto:** confusión sobre la implementación oficial y mayor superficie de mantenimiento.

**Recomendación:** una PR pequeña, con revisión de importaciones, selectores y consumidores de API, eliminando únicamente candidatos demostrados y probando compilación. No borrar archivos de mocks completos: algunos inicializadores vacíos siguen activos y las demostraciones de Cocina alimentan pruebas. En esta auditoría no se eliminó nada.

### M08 — Hay imágenes estáticas de carta sin referencias de aplicación

**Severidad:** MEJORA. **Módulos:** frontend/archivos. **Dificultad:** Baja. **Riesgo de modificar:** Bajo.

**Archivos/evidencia:** [frontend/public/carta](../../frontend/public/carta): 21 JPEG, 8 300 318 bytes. La búsqueda de referencias en TS/HTML/SCSS no encontró consumidores de esas rutas; la carta real usa URLs del backend obtenidas mediante `imagen_clave`.

**Problema/impacto:** recursos de demostración se copian al artefacto estático aunque no participan del flujo actual. No son las imágenes subidas por los usuarios ni forman automáticamente parte del JavaScript inicial.

**Recomendación:** confirmar que ninguna guía/demo externa dependa de esas URLs y retirar o separar esos recursos en una limpieza posterior. Mantener intacto el directorio local de imágenes reales y su placeholder.

### M09 — Falta una comprobación de consistencia del almacenamiento de imágenes

**Severidad:** MEJORA. **Módulo:** M05/archivos. **Dificultad:** Baja. **Riesgo de modificar:** Medio.

**Archivos/evidencia:** [ImagenProductoService.java:45](../../backend/src/main/java/com/laramadita/backend/productos/imagenes/ImagenProductoService.java#L45), líneas 45–51; B/productos/imagenes/AlmacenImagenesLocal.java; docs/manuales/imagenes-productos.md.

**Problema:** el servicio compensa rollback y retira la imagen anterior tras commit, pero una caída del proceso o un fallo de borrado puede dejar archivos huérfanos. El log advierte que requiere limpieza; no se encontró una conciliación de referencias/archivos.

**Impacto:** acumulación de disco a lo largo del tiempo. No demuestra que hoy existan huérfanos ni habilita acceso arbitrario a rutas.

**Recomendación:** comprobación manual inicialmente, en modo de solo lectura, que liste faltantes/huérfanos y conserve respaldo antes de cualquier borrado. Acompañarla del procedimiento de restauración. No añadir un job que borre archivos automáticamente con una comparación incompleta.

### M10 — Formularios no anticipan algunos límites que el backend ya exige

**Severidad:** MEJORA. **Módulo:** M01/UX de formularios. **Dificultad:** Baja. **Riesgo de modificar:** Bajo.

**Archivos/evidencia:** [usuario-formulario.ts:165](../../frontend/src/app/paneles/admin/usuarios/usuario-formulario.ts#L165), líneas 165–166; B/usuarios/api/dto/UsuarioRequest.java y UsuarioActualizarRequest.java; formularios de personal.

**Problema:** varios controles validan obligatoriedad/mínimo, pero no todos los máximos o formatos que ya están en DTO (por ejemplo username de 60 y contraseña de 72 caracteres). La validación backend sigue existiendo; el defecto es la experiencia previa al envío.

**Impacto:** el usuario completa un formulario que parece válido y recibe un rechazo evitable.

**Recomendación:** alinear los límites existentes y sus mensajes en los formularios, manteniendo confirmación de contraseña y validación de servidor. Compartir constantes dentro de cada dominio cuando aporte claridad, sin crear un generador universal de formularios ni confiar en el navegador como autoridad.

## 7. Elementos que NO conviene tocar

Cada entrada es una decisión NO TOCAR, no la afirmación de que todo su entorno esté libre de defectos. Las correcciones identificadas se aplican de manera localizada.

| ID y clasificación | Módulo / archivos y evidencia | Problema que evitar / impacto de cambiar | Recomendación | Dificultad de reemplazo | Riesgo |
| --- | --- | --- | --- | --- | --- |
| N01 · NO TOCAR | Arquitectura; [arquitectura-sistema.md](../../docs/arquitectura/arquitectura-sistema.md), frontend/, backend/, database/ | Un restaurante pequeño no obtiene beneficio de repartir el monolito en servicios; aumenta despliegue y dependencia de red | Conservar Angular + Boot + SQL Server y límites por dominio; ajustar colaboraciones concretas | Alta | Alto |
| N02 · NO TOCAR | M01; [MfaService.java](../../backend/src/main/java/com/laramadita/backend/seguridad/mfa/MfaService.java), MfaCripto, Totp y migración V20 | Reescribir un flujo ya probado de cifrado/recuperación puede crear bypasses y perder capacidad de acceso | Corregir identidad JWT C01 y regresiones puntuales conservando AES-GCM, TOTP, hashes, locks y revocación | Alta | Alto |
| N03 · NO TOCAR | M09/M10; [CajaService.java](../../backend/src/main/java/com/laramadita/backend/caja/service/CajaService.java), cobros/boletas V18 | Cambiar el núcleo de cobro pone en riesgo pagos, saldo, historia e idempotencia que ya están implementados | Conservar cálculo en servidor, céntimos, snapshot y cierre transaccional; corregir movimientos e índice aparte | Alta | Alto |
| N04 · NO TOCAR | SQL; [db/migration](../../backend/src/main/resources/db/migration), V1–V20/checksums coincidentes | Editar migraciones integradas rompe trazabilidad y reproducibilidad | Crear migraciones nuevas solo en la futura implementación; conservar FK/CHECK y unicidad de atención activa | Alta | Alto |
| N05 · NO TOCAR | Tiempo real; [PedidosSocket.java](../../backend/src/main/java/com/laramadita/backend/pedidos/tiemporeal/PedidosSocket.java), ConexionPedidos | Sustituir invalidaciones tras commit por un broker añade operación innecesaria | Mejorar granularidad/recargas y actualizar dependencias; conservar mensajes sin consumo sensible y autorización REST | Media | Alto |
| N06 · NO TOCAR | Frontend; [shared/ui](../../frontend/src/app/shared/ui), rutas diferidas y OnPush/signals | Una nueva librería de estado o componentes para cada botón exige una reescritura sin resolver los defectos actuales | Aprovechar componentes existentes; extraer únicamente piezas repetidas con contrato claro | Alta | Alto |
| N07 · NO TOCAR | JPA/SQL/pruebas; constructores protegidos, callbacks, enums y [cocina.demo.ts](../../frontend/src/app/paneles/cocina/datos/cocina.demo.ts) | Ausencia de referencias directas o de filas no demuestra que reflexión, estados futuros o fixtures sean inútiles | No borrar entidades/columnas/estados por un conteo; conservar fixtures usados por tests y revisar cada candidato M07 | Media | Alto |
| N08 · NO TOCAR | Alcance; [propuesta-web-clientes-pedidos.md](../../docs/arquitectura/propuesta-web-clientes-pedidos.md), docs/fuentes/, boletas simuladas | Reactivar web/clientes/delivery/Google/SUNAT como una «mejora» ampliaría el alcance descartado y la superficie de seguridad | Mantener descartado y etiquetado como antecedente; conservar carácter simulado de boletas/RENIEC | Alta | Alto |

## 8. Arquitectura

El monolito modular es adecuado para una PC central y clientes LAN. La separación Angular/API/SQL está respetada; la dependencia de Internet no forma parte del login TOTP, pedidos, cocina o cobro. Las imágenes y la generación del QR también son locales. Esto debe conservarse (N01).

| Límite examinado | Diagnóstico | Acción relacionada |
| --- | --- | --- |
| Controlador → servicio | Delegación generalmente clara; DTOs específicos por operación | Mantener; no crear controladores CRUD genéricos |
| Servicio → dominio/persistencia | Reglas en entidades y servicios; consultas autorizadas en backend | Corregir reglas incompletas C02/I04 y coordinación C03–C08 |
| Caja/Pedidos/Turnos | Dependencias cruzadas por entidades/repositorios y reglas de cierre | Definir quién bloquea el turno y la atención; no extraer servicios remotos |
| Empleados/Usuarios | Colaboración bidireccional por vínculo y baja de acceso | Coherente con las entidades distintas; conservar operaciones atómicas |
| Compras/Inventario | Recepción toca ambos dominios de forma transaccional | Compartir bloqueo e idempotencia, no duplicar stock |
| Angular dominio → vista | Modelos y helpers compartidos dependen de carpetas Supervisor | I17: mover contratos estables fuera de la presentación |

Los ciclos de importaciones entre paquetes no equivalen a un ciclo de inyección Spring: no se demostró un fallo de arranque por beans circulares. Tampoco se justifica convertir cada consulta entre dominios en una interfaz nueva. La prioridad es fijar invariantes y propietarios de escritura.

`PedidoService` (433 líneas), `TurnoService` (380) y `CajaService` (288) no son por sí solos clases desproporcionadas. Sí merecen atención los métodos que coordinan varias entidades sin exclusión común y el estado Angular que mezcla cola, HTTP y presentación. Separar responsabilidades debe facilitar esas correcciones, no convertirse en un cambio general de arquitectura.

## 9. Frontend

| Panel | Integración observada | Riesgos principales |
| --- | --- | --- |
| Administrador | Personal/usuarios y analítica real de backend; acceso a paneles con la misma identidad | C01; BI voluminoso I07; criterios I18; límites de formulario M10 |
| Supervisor | Turnos/personal, zonas, compras, inventario, productos y carta conectados | I02, C03–C05/C07–C08; búsqueda I10 y contratos I17 |
| Mesero | Mesas, borradores, envíos, anulaciones y alertas reales | C02/C10; catálogo I04–I05; recargas I08; táctil M03 |
| Cocina | Tarjeta por atención, responsable, checks y confirmación explícita | Dependencia de turnos; zonas I19; fullscreen M04; Tomcat C09 |
| Caja | Sesión propia, pagos combinados, excepción por productos, boletas y cierre | Movimientos C06; turnos C07; índice I03; recargas I08 |

La aplicación ya aprovecha OnPush, signals/computed y rutas diferidas. No se encontró una razón para introducir otra librería de estado. `takeUntilDestroyed` y limpieza de timers aparecen en componentes; no corresponde afirmar que todas las suscripciones son fugas. La vida de un servicio raíz, en cambio, supera a la de la página y exige una frontera explícita de identidad (C10).

Las URLs de negocio se construyen con `environment.apiUrl`; la dirección local del proxy está en configuración. No se encontró conexión directa a SQL desde Angular. La API relativa permite un despliegue de mismo origen; el proxy de desarrollo no sustituye el proxy de entrega.

Los guards mejoran navegación, pero la seguridad reside en el backend. Hoy discrepan para funciones temporales (I02). El intercambio de DTOs y los mapeos a etiquetas españolas son razonables; conservar tipos explícitos y evitar ampliar strings manuales de estado. El manejo de carga/error/confirmación merece más atención que cambiar la estética global (I11, M02/M05).

## 10. Backend

### Entidades, JPA y consultas

Hay 33 entidades, DTOs de respuesta y `open-in-view=false`. Las respuestas se construyen dentro de servicios transaccionales; no se encontró serialización accidental del grafo JPA ni un problema general de LazyInitialization. No se recomienda activar OSIV para ocultar cargas mal diseñadas.

Las colecciones de receta/componentes de Producto usan Set y hay `@BatchSize`/`EntityGraph`. Cargar ambas puede multiplicar filas intermedias; eso requiere medida y no debe confundirse automáticamente con `MultipleBagFetchException`. La desduplicación actual también debe examinarse antes de retirarla. No se detectó una necesidad general de añadir equals/hashCode a entidades mutables.

`orphanRemoval` es adecuado para editar una colección propia aún editable, pero necesita el bloqueo correcto en compras (C08). En zonas/mesas con historial, borrar físicamente exige otra consideración (I19). La ausencia de `@Version` en las entidades no es un defecto universal: pedidos/cobros ya emplean locks; los escritores no coordinados sí necesitan corrección.

### Endpoints y manejo de errores

Se inventariaron 98 anotaciones de mapeo HTTP. Las operaciones específicas —enviar pedido, iniciar preparación, terminar, cobrar, recibir— expresan mejor el negocio que un PATCH genérico de estado. No se demostraron endpoints exactamente duplicados que justifiquen eliminarlos. Hay GET de detalle sin consumidor Angular actual; una API puede seguir utilizándose por Postman o futuros consumidores y no se declara obsoleta solo por eso.

Las respuestas ProblemDetail y los mensajes de negocio evitan devolver SQL/stack traces en los casos habituales. Permanecen conversiones de parámetros que llegan al manejador genérico (I13), y el frontend a veces absorbe un fallo útil (I11). Los errores de almacenamiento tienen compensación y registro; no se halló exposición del secreto TOTP por DTO o log.

Las respuestas más problemáticas por tamaño son analítica, estado de caja y listados de catálogo con relaciones (I06–I09). No conviene partir todos los DTOs: separar resumen/detalle donde exista un consumidor y una reducción concreta.

### Estados y fuentes de verdad

| Familia / archivos bajo B/ | Estados o distinción revisada | Conclusión |
| --- | --- | --- |
| usuarios/model/RolNombre; unidadesnegocio/model/NombreUnidad | Cinco roles; RESTAURANTE/POLLERIA | ADMINISTRADOR vigente; no reintroducir DUEÑO; función temporal separada (I02) |
| turnos/model/EstadoTurno | ABIERTO, EN_CIERRE, CERRADO | Invariantes de apertura/cierre vulnerables a carrera C07 |
| zonas/model/EstadoMesa y UsoZona | DISPONIBLE, OCUPADA, PENDIENTE_PAGO; SIN_USO/HISTORIAL/OPERACION_ACTIVA | Estado operativo de mesa distinto de uso/configuración; para llevar falta en control de zona I19 |
| pedidos/model/EstadoAtencion y TipoAtencion | ABIERTA, PENDIENTE_PAGO, CERRADA; MESA/PARA_LLEVAR | Pago cierra/libera; cierre compensatorio por turno es peligroso C07 |
| pedidos/model/EstadoPedido | BORRADOR, ENVIADO_COCINA, EN_PREPARACION, PREPARADO, CERRADO, CANCELADO | No eliminar valores por ausencia de filas; presentación agrupa varios en Nuevo/En proceso/Listo |
| pedidos/model/EstadoItemPedido y EstadoCocinaItem | ACTIVO/CANCELADO y PENDIENTE/EN_PREPARACION/PREPARADO | Son ejes distintos: anulación y preparación no deben fusionarse |
| pedidos/model/TipoEventoPedido | MODIFICACION, CANCELACION, INICIO_PREPARACION, PREPARACION | Conserva historia; un check individual no equivale a terminar el pedido |
| compras/model/EstadoCompra | PENDIENTE, PARCIAL, RECIBIDA, CANCELADA | Transiciones secuenciales razonables; C05/C08 afectan reintento y concurrencia |
| productos/model/EstadoCarta y EstadoProductoCarta | ACTIVA/CERRADA y DISPONIBLE/AGOTADO | Distintos niveles; elegibilidad y vigencia se revalidan incompletamente I04 |
| productos/model/AmbitoCarta y AmbitoProducto | Unidad de carta; producto RESTAURANTE/POLLERIA/AMBOS | AMBOS corresponde al producto; conservar distinción y validación por unidad |
| productos/model/CategoriaProducto y SeccionCarta | Categoría del producto frente a ubicación de oferta/menú | No son enums duplicados; C02 debe validar su combinación |
| insumos/model/EstadoStock y FiltroEstadoInsumo | NORMAL/STOCK_BAJO/AGOTADO frente a ACTIVOS/INACTIVOS/TODOS | Estado calculado de existencias distinto de filtro de actividad; I18 |
| insumos/model/UnidadMedida | UNIDAD, KILOGRAMO, GRAMO, LITRO, MILILITRO | Conversión requiere preservar historia y precisión C04 |
| inventario/model/TipoMovimientoInventario | ENTRADA_COMPRA, SALIDA_RECETA, AJUSTE_ENTRADA, AJUSTE_SALIDA | Solo se encontró escritor del primero; valores pendientes no son código muerto I20 |
| proveedores/model/TipoDocumento | RUC/DNI | Catálogo limitado; no implica consulta real RENIEC |
| Caja y pagos, estados string/SQL | Sesión ABIERTA/CERRADA, pago CONFIRMADO y tipos de movimiento | Mantener coherencia API/SQL; no derivar saldo únicamente de una etiqueta |

Activo, archivado, función temporal, rol y cargo representan conceptos distintos. Tampoco son duplicación incorrecta el total de una boleta congelada y un total recalculado para una cuenta abierta. Los problemas son las divergencias específicas C02/C04/C07/I18, no la existencia de varias capas de representación.

## 11. SQL Server

### Estructura e integridad

El esquema cubre identidad/personal/MFA; unidades, horarios, turnos/asistencia; proveedores/compras/recepciones; productos, componentes, recetas y cartas; zonas/mesas/atenciones/pedidos/historial; caja/cobros/pagos/comprobantes; movimientos de inventario. No se encontraron tablas de web pública, clientes con cuenta, delivery web o OAuth Google.

Las tablas sin movimientos actuales o columnas opcionales no se declaran sobrantes. `sysdiagrams` pertenece a la herramienta de diagramas; `flyway_schema_history` mantiene migraciones. Estados y referencias de funciones pendientes de inventario conservan intención documentada. Suprimirlos requiere una decisión de alcance independiente (N07).

El control de FK/CHECK y unicidad aporta defensas reales: atención activa por mesa, caja abierta por usuario, operación de cobro y relaciones de pago. Los puntos a corregir son el índice incompatible de caja I03, las invariantes de turno C07 y la futura clave de salida por receta I20. No se encontró motivo para desactivar constraints.

### Índices y tipos

| Evidencia | Lectura técnica / recomendación vinculada |
| --- | --- |
| `UX_turno_abierto_unidad` y `UX_turnos_unidad_abierto` | Solapan columnas con filtros distintos; ninguno asegura un solo turno global. Revisarlos juntos al resolver C07, sin retirar uno únicamente por parecido |
| `UX_caja_abierta_turno` y `UX_caja_usuario_abierta` | Restricciones incompatibles con cajas simultáneas de distintos cajeros en el mismo turno (I03) |
| Índices FK de pedidos/atenciones/pagos y movimientos por insumo/fecha | Útiles para consultas operativas; conservar salvo medición que justifique cambio |
| Consultas por fecha de pago/cobro/fin de atención | Candidatos para evaluar índices de fecha y combinaciones con unidad/estado, mediante plan real y volumen representativo (I07) |
| Movimientos globales recientes | Un índice que empieza por insumo no sustituye necesariamente uno orientado a fecha global; medir I09 |
| MFA usuario/expiración | Adecuado para desafíos por usuario; limpieza global por expiración debe observarse si acumula volumen |
| DECIMAL(18,3), DECIMAL(18,4), importes monetarios | Precisión intencional; alinear DTO y preservar snapshots, C04/I13 |

No se capturaron planes de ejecución ni estadísticas de carga. Por ello no se recomienda crear todos los índices candidatos ni afirmar que una consulta siempre hace scan. Tampoco se propone almacenar más agregados para resolver BI antes de simplificar consultas y respuestas.

Las 20 migraciones exitosas coinciden con el CRC32 calculado sobre sus líneas UTF-8, sin BOM/saltos, y el historial consultado. Esta comparación no reemplaza una validación Flyway en entorno de entrega. Ninguna migración se modificó. La próxima numeración debe decidirse al implementar después de sincronizar develop; no se reserva V21 desde esta auditoría.

## 12. Seguridad

| Superficie | Resultado de revisión | Hallazgos / límite |
| --- | --- | --- |
| JWT | Firma HS256, emisor, expiración y MFA verificados; autoridades leídas de cuenta actual | Identidad mutable explotable C01; duración predeterminada 480 minutos no es por sí sola bypass |
| Roles/permisos | Administración permanente restringida; validaciones de servicios además de botones | Función temporal inconsistente I02 |
| Mesero/IDs | Propiedad de atención y turno comprobada en `PedidoService.exigirAcceso` | No se halló lectura arbitraria de atención ajena por cambiar ID; C10 es exposición de caché local |
| Caja/IDs | Escrituras sobre sesión propia; bloqueo de usuario/atención y comprobación de saldo | C06/C07/I03; lectura del turno para operar no se considera automáticamente IDOR |
| Supervisor | No crea cuentas ni roles permanentes; no cambia su propia función ni expulsa su propia asistencia | Mantener esas validaciones backend; probar matriz temporal I02 |
| Rutas públicas | Login/verificación, imagen de catálogo, handshake y `/error` | Handshake exige ticket en interceptor; imagen pública por clave de catálogo no implica web de clientes |
| CSRF/CORS | Sesión stateless con Bearer y orígenes configurables | Deshabilitar CSRF no constituye aquí un hallazgo aislado; validar orígenes reales en entrega I16 |
| SQL/XSS | Parámetros SQL/JPA; interpolación Angular; impresión escapa contenido | No se identificó inyección propia demostrable; no equivale a pentest exhaustivo |
| Dependencias | Avisos contrastados con versiones instaladas | C09; no todas las alertas de tooling aplican a la SPA publicada |
| Secretos/Git | Variables de entorno, `.env.example` de plantilla e ignores apropiados | No se encontraron credenciales reales en archivos versionados examinados; no se certifica todo el historial remoto de Git |

El administrador inicial se configura por variables y no funciona como una contraseña maestra permanente. Los ejemplos de credenciales examinados eran placeholders o fixtures. No se publican en este informe URLs privadas, valores de variables, tokens ni secretos de usuarios.

### Archivos e imágenes

Se revisaron normalizador, adaptador local, API y editor de imagen. Solo Supervisor/Administrador escriben. Se limita a WebP/JPEG/PNG de hasta 1 MiB y 1600 px por lado; se examinan formato real y dimensiones antes de decodificar y se redibuja a JPEG de hasta 800 px, sin recorte. El nombre es opaco, se valida la clave/ruta y el acceso local impide seguir enlaces simbólicos en las comprobaciones relevantes. La lectura exige una referencia de producto y responde con MIME fijo y `nosniff`.

No se encontró una ruta que permita escribir el nombre enviado por el usuario como una ruta arbitraria ni servir un archivo ejecutable bajo su MIME original. Las pruebas de normalización/almacén ejecutadas apoyan esa evaluación; no se realizó fuzzing exhaustivo de decodificadores. Reemplazo/borrado compensa transacción; la recuperación frente a caída del proceso requiere conciliación y respaldo (M09/I16). Las imágenes no se añaden a Cocina/Caja.

### WebSocket

El POST autenticado obtiene un ticket de 30 segundos y un solo uso; el handshake consume ese pase. El cliente mantiene una conexión raíz con reconexión exponencial de 1 a 20 segundos y limpieza por identidad. Los mensajes son invalidaciones/tipos de evento, sin platos, importes, nombres o secretos; el contenido se recupera por API con permisos.

Un socket establecido no revalida continuamente `mfaVersion`; el ticket comprueba cuenta habilitada al consumirlo. Esto limita la revocación inmediata del canal de avisos, pero no demuestra acceso a datos privados porque el canal no los contiene y las peticiones REST sí revalidan sesión. Si se incorporan datos sensibles en eventos, habrá que cambiar autorización/revocación antes de enviarlos. Hoy conviene conservar ese contrato y corregir recargas I08, cobertura de catálogo I05 y Tomcat C09.

## 13. 2FA

**Evaluación:** diseño consistente con la regla de acceso interno mediante contraseña y TOTP. C01 afecta a la identidad del JWT posterior; no se encontró un endpoint de login que entregue JWT antes del segundo factor.

| Etapa / evidencia | Comportamiento observado |
| --- | --- |
| B/seguridad/service/AuthService.java:24–35 | Verifica contraseña y devuelve desafío MFA; no emite JWT |
| B/seguridad/mfa/MfaService.java:29–51 | Desafío aleatorio opaco, almacenado como hash, cinco minutos, vinculado a versión y contraseña; número de desafíos limitado |
| Configuración inicial/QR | Secreto solo para la configuración pendiente, sin persistencia del QR en el navegador; no se consulta una cuenta Google |
| Totp | Secreto aleatorio, seis dígitos, ventana acotada y rechazo de pasos ya aceptados |
| MfaCripto | AES-256-GCM, clave de 32 bytes separada del JWT, IV aleatorio y asociación al ID de usuario |
| MfaService.java:60–104 | Bloqueo de usuario, relectura de desafío, consumo y emisión de sesión al verificar |
| Fallos | Límite por desafío y bloqueo de cuenta persistido; la transacción conserva fallos aun cuando responde error |
| Recuperación | Diez códigos aleatorios; hashes, consumo único, sin exposición en listados administrativos |
| Reset administrativo | Limpia secreto, desafíos y recuperación; incrementa versión e invalida tokens anteriores de esa identidad |
| Último acceso/asistencia | Se registran tras segundo factor exitoso, no al validar contraseña |
| Angular | JWT solo tras verificar; sessionStorage para token, desafío en estado del login |

Las pruebas unitarias de TOTP/cifrado se ejecutaron; la clase de integración `MfaSqlServerTest` se leyó pero no se ejecutó en esta auditoría. No se certifica aquí sincronización de reloj de las PCs, recuperación de desastre ni configuración de HTTPS de un despliegue real. Esos puntos forman parte de I14/I16, junto con conservar de forma segura la clave de cifrado al migrar el servidor. No debe deshabilitarse MFA para solventar un problema de instalación.

## 14. Rendimiento

### Frontend

El build produjo 609,80 kB iniciales y una estimación de transferencia de 113,42 kB; la advertencia de tamaño inicial no significa que la LAN transfiera el tamaño sin comprimir. El error bloqueante es el estilo del login (I01). La hoja global pesa 331,44 kB sin comprimir (M06).

Los riesgos más claros son peticiones redundantes por invalidación y carga inicial (I08), búsquedas sin cancelación (I10), estado raíz que sigue activo, y análisis de conjuntos grandes en cliente (I07/I09). Los intervalos de 15/30 segundos para relojes están normalmente ligados al componente y no consultan la base; no son equivalentes a polling de pedidos. La consulta periódica de `/auth/me` tiene una función de actualización de permisos, aunque su manejo de errores debe corregirse (I11).

No se encontró una fuga general de URLs de imagen: el editor revoca object URLs. Las fotos usan lazy loading/decodificación asíncrona y el backend reduce tamaño. Las 21 imágenes estáticas sobrantes afectan al artefacto y mantenimiento, no demuestran una descarga inicial de 8 MB (M08).

### Backend y SQL

Prioridades: consultas por elemento en estado operativo I06; detalle analítico excesivo I07; listados completos I09; efectos de GET y bloqueos I12. Las transacciones de escritura deben seguir siendo cortas, con orden de locks consistente; no se propone hacerlas asíncronas para evitar bloqueos y perder atomicidad.

Los bloqueos de atención y usuario son una defensa necesaria para cobros/cocina. El problema es la coordinación ausente en otros escritores. Tampoco es conveniente agregar caché global al catálogo mientras su invalidación está incompleta. Primero corregir coherencia, medir consultas/bytes/tiempo y luego optimizar el punto observado.

## 15. Responsive/UX

La revisión responsive fue de estilos, plantillas y navegación. **No se ejecutó una matriz visual de navegadores/dispositivos**, por lo que no se asegura ausencia total de overflow o conformidad de accesibilidad.

| Panel y prioridad real | Base favorable | Verificación/cambio pendiente |
| --- | --- | --- |
| Mesero: celular, luego tablet | Cards, navegación móvil, reloj desde envío, acciones principales amplias, safe area | M03; probar notas, nombres largos, teclado y modales con borrador/error; cambio de usuario C10 |
| Administrador: desktop y móvil utilizable | Layout lateral/rail/navegación móvil; tablas y gráficos adaptados | Rangos grandes y estados carga/error I07/I11; contrastar tablas, leyendas y filtros a 360 px |
| Supervisor: desktop/tablet y móvil funcional | Tablas con alternativas móviles, formularios en diálogo | Teclado/foco M02; búsquedas I10; formularios extensos y errores de recarga |
| Cocina: pantalla amplia/tablet | Tablero normal de columnas automáticas, scroll interno, texto por estado/responsable | M04; probar fullscreen a 768/1024 px, orientación y tickets largos |
| Caja: desktop y adaptación razonable | Distribución de escritorio con listas internas; reglas de una columna y filas móviles con etiquetas | Movimiento confirmado con recarga fallida C06; boleta/precuenta y cobro combinado en pantalla estrecha |

Los breakpoints globales contemplan sidebar amplia desde 1200 px, rail intermedio y navegación móvil bajo 768 px. Hay `minmax(0,1fr)`, `dvh`, overflow controlado y tablas con desplazamiento o cards. Una tabla ancha con scroll interno no se considera automáticamente una pantalla rota.

La paleta general, tipografía de sistema/fallback, radios y cards mantienen una familia visual; el login naranja y monitor oscuro son variantes intencionales. Los ajustes justificables son estados semánticos M01, controles táctiles M03 y diálogo M02. No se recomienda uniformar a la fuerza todos los tamaños de pantalla ni quitar densidad útil a Caja/Cocina.

La matriz final debe incluir 360/390 px, tablet vertical/horizontal de 768/1024 px y desktop de 1366/1920 px; además zoom, textos largos, errores, carga lenta, vacío y conexión perdida. Esto es validación pendiente y no evidencia fabricada de fallos actuales.

## 16. Código duplicado/reutilización

| Patrón / evidencia | ¿Merece refactorización? | Recomendación vinculada |
| --- | --- | --- |
| Nombre/iniciales en layout, Mesero, Cocina y Caja | Sí, helper pequeño; componente si coincide el marcado | M05; no mover negocio al componente compartido |
| Carga/error/vacío y avisos repetidos | Sí donde el comportamiento es igual | I11/M05; conservar mensajes específicos de dominio |
| Dialogo, FotoProducto, Icono, TablaListado, Paginacion y FiltrosConsulta | Ya hay reutilización útil | Ampliar el existente M02; evitar paralelos |
| Estados, colores, radios/superficies SCSS | Sí, tokens semánticos y pocas variantes | M01/M06; revisar especificidad y contexto |
| Texto descriptivo y documentos peruanos | Ya hay helpers en backend/frontend | Conservar; validación en ambas capas es necesaria |
| Rol permanente/función temporal | Sí, política backend de permiso operativo | I02; no unificarla con administración de cuentas |
| Desduplicación en ProductoService:159, CartaService:186, CartaResponse:36 y carta.vista.ts:48 | Revisar; no todos usan la misma clave | ID de entidad y producto+sección no son equivalentes; medir origen de filas multiplicadas antes de abstraer |
| Céntimos/importe en Caja y analítica | Repetición pequeña y con consumidores distintos | Mantener por ahora; no crear un «servicio de todo el dinero» sin reglas comunes suficientes |
| CRUD de empleados/proveedores/productos | Parecido visual con reglas diferentes | Conservar formularios y servicios propios; compartir controles simples solo si aportan comportamiento |
| Botones, inputs, combobox y tooltips sencillos | No necesitan todos un wrapper Angular | Usar clases/primitivas Bootstrap; extraer accesibilidad/comportamiento repetido, no etiquetas HTML |
| Reglas frontend/backend/SQL | Duplicación deliberada de defensa y UX | Alinear I13/M10; nunca eliminar validación backend porque el formulario la realiza |

No se identificó una necesidad de fusionar DTOs solo por parecido. Separar apertura, cierre, movimiento, cobro y recepción expresa intenciones distintas. La reutilización con mayor retorno es contrato de dominio, permiso efectivo y ciclo de estado; una superclase CRUD genérica sería contraproducente.

## 17. Código muerto

**Clasificación de los candidatos:** M07 · MEJORA; dificultad Baja; riesgo Medio. Evidencia: búsqueda de símbolos completos en TS/HTML y pruebas, selectores/imports y referencias Java. Ausencia local de referencias es evidencia de candidato, no autorización para borrar APIs o elementos usados por reflexión.

| Candidato | Evidencia concreta | Tratamiento recomendado |
| --- | --- | --- |
| F/shared/ui/bloque-grafico/bloque-grafico.ts:45 | `BloqueGrafico` solo en su declaración; sin consumidor/import/selector encontrado | Revisar y retirar en limpieza futura si se confirma |
| F/shared/ui/tarjeta-modulo/tarjeta-modulo.ts:105 | `TarjetaModulo` solo en su declaración; sin consumidor encontrado | Igual |
| F/paneles/supervision/datos/supervision.demo.ts:20 | `SupervisionDemo` no tiene inyección/import consumidor | Candidato claro de demo sustituido por HTTP |
| F/paneles/supervision/carta/carta.vista.ts:80 | `reemplazarSeccion` solo se declara | Helper candidato; conservar los otros exports usados |
| F/paneles/supervision/datos/supervision.mocks.ts:61–73 | `proveedoresIniciales`, `comprasIniciales`, `insumosIniciales`, `movimientosIniciales` sin consumidores | No eliminar todo el archivo; `turnoInicial` sí se usa |
| F/core/guards/auth.guard.ts:14 | `authGuard` solo se declara; las rutas usan `rolGuard` | Revisar únicamente ese export; `invitadoGuard` e `inicioGuard` siguen usados |
| F/paneles/cocina/datos/cocina.demo.ts:4,170 | `CONTEXTO_COCINA_DEMO` y `nuevoPedidoDemostracion` sin consumidores | Candidatos; `pedidosDemostracion` sí alimenta cocina-inicio.spec.ts |
| B/productos/repository/ProductoRepository.java:45,53,59 | `findByAmbitoInAndActivoTrueOrderByNombreAsc`, `existeEnAlgunaCarta`, `existeComoComponente` solo declarados | Confirmar contrato y retirar selectivamente |
| B/pedidos/repository/AtencionRepository.java:35 | `findFirstByMesa_IdAndFechaFinIsNull` sin invocaciones | Candidato de repositorio |
| B/insumos/repository/InsumoRepository.java:22,69,72 | `existsByNombreIgnoreCase` y dos contadores de stock sin invocaciones | No confundir con la variante `AndIdNot`, que sí se usa |
| B/empleados/repository/EmpleadoRepository.java:12 | `findAllByOrderByApellidosAscNombresAsc` solo declarado | Candidato; conservar búsquedas con usuario usadas |
| B/compras/repository/RecepcionRepository.java:11 | `findByCompra_IdOrderByFechaRecepcionAsc` solo declarado | Candidato |
| frontend/public/carta/ | 21 JPEG sin referencia en fuente | M08; comprobar consumidores externos antes de retirar |

No se declara muerto un endpoint GET de detalle solo porque Angular trabaje con listados; su contrato puede ser consumido fuera de esa vista. `/cocina/historial` llega a una pantalla Proximamente: es un pendiente explícito, no una ruta que pueda eliminarse sin revisar alcance. Redirects antiguos pueden conservar navegación compatible.

Tampoco se declaran muertos estilos solo por no encontrar su selector textual: Angular puede construir clases dinámicas. No se obtuvo cobertura CSS de navegador. Enums futuros, constructores JPA, callbacks y tablas vacías se conservan conforme a N07.

## 18. Pruebas

### Resultado ejecutado en esta auditoría

| Verificación | Resultado | Límite |
| --- | --- | --- |
| Angular producción: `npm.cmd run build` | Falló, código 1, budget del login | I01; no es un error de TypeScript demostrado |
| Angular: `npm.cmd test -- --watch=false` | 190 pruebas, 32 archivos, todas pasan | HTTP simulado; no prueba navegador real/SQL |
| Maven offline, selección unitaria | 221 pruebas, 28 clases, cero fallos/errores | Compila fuentes/pruebas; excluye contexto/SQL |
| JWT: clases reales + repositorio simulado | Token MESERO aceptado como ADMINISTRADOR tras reutilizar username | C01 reproducido sin red/SQL ni datos reales |
| SQL SELECT y checksums | Integridad consultada sin inconsistencias y V1–V20 coincidentes | Fotografía local; sin prueba de carga/carreras |
| `npm audit` | Ocho paquetes afectados: 6 high, 1 moderate, 1 low | No se ejecutó fix; clasificación de aplicabilidad C09 |

La selección Maven utilizada fue:

    mvn -o -Dmaven.repo.local=C:\Users\user\.m2\repository test "-Dtest=*Test,!*SqlServerTest,!BackendApplicationTests,!PedidosSocketTest"

Se invocó el ejecutable Maven 3.9.16 ya disponible en la caché del wrapper. Hubo restricciones de acceso del sandbox en las primeras invocaciones y se repitieron con acceso aprobado; no se interpretan como defectos del wrapper/proyecto.

Quedaron excluidas `BackendApplicationTests` (1), `CajaSqlServerTest` (21), `PedidoSqlServerTest` (34), `ImagenProductoSqlServerTest` (6), `MfaSqlServerTest` (13) y `PedidosSocketTest` (2). Los números entre paréntesis corresponden a reportes **preexistentes**, no a ejecuciones de esta auditoría. Sumar todos los XML de `target/surefire-reports` daría 298 y atribuiría erróneamente esas 77 pruebas anteriores a esta ejecución. Solo se atribuyen aquí las 221 ejecutadas.

### Cobertura útil y vacíos

Hay pruebas de servicios de usuarios/empleados, turnos, compras, insumos, productos/carta/recetas, pedidos y zonas; pruebas de TOTP/cifrado y archivos; además integración SQL para pedidos, caja, MFA e imágenes. Los escenarios de cocina y cobro ya cubren reglas específicas y no deberían descartarse por «demasiado detalle».

Los vacíos de mayor valor son C01–C08, cambio de identidad C10, matriz rol/función I02, varias cajas I03, invalidación de carta I05 y respuestas fuera de orden I10. Para SQL: dos conexiones y barreras controladas, comprobando stock/estado/historial tras ambos commits. Un mock que verifique que se llamó `save` no demuestra exclusión ni restricciones SQL.

No se midió cobertura porcentual ni se justifican tests de cada getter, clase SCSS o botón. Faltan evidencia de pipeline automatizado y perfil SQL aislado (I14); una comprobación de build y las regresiones de integridad aportarían más que una meta de 100 %.

## 19. Documentación

| Documento/contexto | Comparación con implementación | Acción |
| --- | --- | --- |
| AGENTS.md | Define tecnología, roles, operación, MFA e imágenes vigentes | Fuente prioritaria; mantener reglas aprobadas |
| docs/requisitos/requisitos-sistema.md | Conserva resúmenes antiguos de login/alertas; reconoce pendiente consumo M04 | Actualizar estado por módulo, sin borrar requisitos históricos I16/I20 |
| panel-mesero.md:142–147 / panel-cocina.md:82–86 | Caja/cobro/liberación todavía aparecen como pendientes | Etiquetar etapa histórica o actualizar guía vigente I16 |
| manual-configuracion-equipo.md:473–477 | V1 aparece como migración actual | Reflejar V20 y procedimiento de actualización real I16 |
| autenticacion-2fa.md | Flujo coincide con implementación; validación de compilación quedó desfasada | Actualizar evidencia de build; conservar separación Google Authenticator/Google Sign-In |
| imagenes-productos.md / panel-caja.md | Describen almacenamiento y cobro simulados que sí existen | Completar restauración y limitaciones, preservando contratos |
| propuesta-panel-administrador.md | Analítica real; diferencia de cohortes/pagos intencional; criterio multidiario difiere de AGENTS | Resolver definición I18; no llamar «ganancia» al importe ni «IA externa» al análisis |
| propuesta-web-clientes-pedidos.md | Encabezado DESCARTADA POR AHORA; antecedente no implementado | Mantener esa advertencia; no presentarla como funcionalidad actual N08 |
| docs/fuentes/ | Evidencia original de requisitos y arquitectura | Preservar; decisiones técnicas posteriores tienen prioridad |
| docs/documentacion/inventario-completo-sistema.md | Archivo local no versionado preexistente | Referencia auxiliar conservada; no sustituye evidencia del código |

No se encontró autenticación Google de clientes ni tablas/rutas de entrega web activas. Las propuestas no deben confundirse con tareas pendientes obligatorias. Los conteos de pruebas de una fecha anterior pueden conservarse si llevan fecha; no deben presentarse como certificación del estado actual.

La guía final debe permitir que otra persona instale frontend/backend/SQL, configure variables, restaure BD+imágenes+clave MFA y use los cinco paneles en LAN con HTTPS/WSS. Esto requiere una prueba de operación, no solo más páginas de documentación (I16).

## 20. Escalabilidad

Estimación cualitativa para el escenario solicitado; no es benchmark ni compromiso de capacidad.

| Escenario | Qué parece razonable | Cuello de botella visible / medida proporcional |
| --- | --- | --- |
| 100 empleados | Catálogo pequeño para SQL Server y formularios actuales | Autoridades/funciones coherentes I02; DTOs ligeros y búsqueda sin recargas cruzadas |
| 200 mesas | Volumen de entidades modesto | N+1 y recarga completa por evento I06/I08; agrupar lecturas por atención/zona |
| 1 000 productos | SQL puede consultar ese catálogo sin nueva arquitectura | Grafos receta/componentes y payload completo I09; separar selector ligero y detalle, filtrar en servidor |
| 100 000 pedidos históricos | El almacenamiento relacional es apropiado | BI anual, subconsultas y JSON de detalle I07; agregados SQL, filtros, páginas e índices medidos |
| Más movimientos/pagos | Mantener transacciones e índices operativos | Historia truncada y consultas amplias I09; claves idempotentes C05/C06 |
| Más imágenes | Normalización actual reduce costo por foto | Espacio, backup y huérfanos M09; dimensionar almacenamiento local y observar crecimiento |
| Más clientes simultáneos | Un servidor LAN sigue siendo un diseño razonable | Bloqueos correctos C03–C08 y fan-out de invalidaciones I08; medir antes de ampliar hardware |

El riesgo no es que SQL Server «no soporte 100 000 pedidos», sino el uso actual de consultas, payload y concurrencia. No hay evidencia que justifique Redis, Kafka, Kubernetes, CQRS, event sourcing o microservicios. Una sola instancia también conserva la semántica actual de tickets WebSocket y límites en memoria; distribuirla exigiría más trabajo que beneficio en este alcance.

## 21. Deuda técnica

| Grupo | IDs | Tratamiento |
| --- | --- | --- |
| Seguridad e integridad | C01–C10 | Bloquean una entrega operativa confiable; corregir y probar primero |
| Compilación y contrato operativo | I01–I05, I19 | Build, permisos, cajas simultáneas, catálogo y zonas antes de aceptación |
| Rendimiento/coherencia de lecturas | I06–I13 | Priorizar recorrido real; algunas mejoras pueden ser incrementales con volumen acotado |
| Pruebas y operación/documentación | I14–I16 | Necesarios para validar sin afectar datos y reproducir entrega |
| Mantenibilidad y criterios | I17–I18 | Refactorización pequeña y definición de KPI; sin reescritura |
| Alcance pendiente | I20 | Aceptación explícita de M04 parcial o tarea funcional independiente |
| Acabado/limpieza | M01–M10 | Después de estabilizar las invariantes; no todos bloquean una demostración académica |
| Conservación | N01–N08 | Restricciones de la corrección: evitar regresiones y ampliación de alcance |

No se ofrecen estimaciones en horas sin acordar quién hará las pruebas SQL y el despliegue. Baja/Media/Alta describen esfuerzo relativo; «riesgo Alto» significa que una corrección puede afectar reglas sensibles y necesita regresión, no que deba posponerse indefinidamente.

## 22. Plan recomendado de corrección

### FASE 1 — Riesgos críticos

1. C01: identidad inmutable de JWT, rechazo del formato anterior y caso renombrar/reutilizar. C10: limpieza/cancelación de estado por identidad.
2. C02: validar combinaciones/filas de menú y precios en backend antes de permitir escritura.
3. C03/C08: bloqueo compartido para escritores de insumo/compra y revalidación bajo lock. C04: preservar historia; la restricción de cambio de unidad es la opción inicial más pequeña.
4. C05/C06: claves persistentes de operación para recepción y movimiento, con reintento y contenido comprobados; separar fallo de recarga y de confirmación.
5. C07: coordinar cierre/apertura con operaciones nuevas, sin cerrar consumo pendiente por reparación silenciosa.
6. C09: versiones compatibles corregidas de dependencias aplicables, con regresión de build, login y WebSocket.

**Salida de fase:** cada crítico tiene una prueba que antes fallaba o una comprobación equivalente reproducible; los casos de concurrencia se validan en SQL aislado. Preparar ese entorno I14 acompaña esta fase, aunque figure en importantes.

### FASE 2 — Problemas importantes

Resolver I01–I05 e I19 para aceptación de los cinco paneles; I13–I16 para validación/entrega segura. Definir I18 y el alcance I20 con el equipo. Medir y reducir los recorridos I06–I09; corregir respuestas fuera de orden I10 y errores I11. Separar mantenimiento de GET I12 después de asegurar invariantes. Aislar contratos de vista I17 solo donde facilite esos cambios.

Las migraciones necesarias se crean en una rama futura, después de sincronizar develop; no se alteran V1–V20. Las correcciones se revisan por el desarrollador antes de integrar.

### FASE 3 — Limpieza/reutilización

M05/M07/M08: piezas compartidas concretas y retiro confirmado de restos; conservar fixtures y APIs no deprecadas. M06/M09: peso de estilos y conciliación de archivos con medición/lectura primero. Aplicar las decisiones N01–N08 durante toda la corrección.

### FASE 4 — Responsive/UX final

M01–M04/M10: estados, diálogo, táctil, fullscreen y validación de formularios. Ejecutar la matriz de tamaños/paneles de la sección 15, teclado, contenido largo y errores. Confirmar que los cambios de tokens/globales no alteran impresión ni la pantalla de Cocina.

### FASE 5 — Validación final

- Build Angular de producción exitoso y pruebas frontend/backend unitarias.
- Integración SQL aislada: dos meseros misma mesa, dos cobros, recepción parcial repetida, recepción/edición/cancelación concurrentes, doble movimiento, cierre con apertura simultánea y dos cajas propias.
- MFA: alta, verificación, código repetido, expiración, bloqueo, recuperación única, reset y JWT antiguo; incluir C01 y cambio de cuenta sin recargar la SPA.
- Matriz rol permanente/función temporal, propiedad de atención y preparación ajena. ADMINISTRADOR conserva entrada a paneles sin cambio de identidad.
- Dos clientes verifican catálogo, cocina, mesa por cobrar, cobro/liberación y reconexión sin recarga manual.
- Imágenes inválidas/sobredimensionadas, reemplazo/rollback, placeholder y restauración de archivos.
- Comparar KPI/saldos con SQL conocido; capturar consultas/tiempos con volumen representativo, sin prometer un benchmark no realizado.
- Instalar y restaurar en otra máquina con BD, imágenes y clave MFA; HTTPS/WSS y rutas SPA; documentación de alcance y pendientes vigente.
- Revisar diff, secretos, rama y migraciones. Revisión humana antes de integrar; sin merges automáticos.

**Obligatorio antes de entregar como sistema operativo:** resolver C01–C10, lograr I01, corregir I02/I03 y validar los cinco paneles; asegurar catálogo/zonas I04/I05/I19, límites que alteren cantidades I13, pruebas aisladas y entrega reproducible I14–I16. M04 parcial I20 debe quedar aceptado expresamente o completarse conforme al requisito. Las mejoras cosméticas no tienen la misma urgencia que identidad, stock y dinero. No se afirma que una entrega académica de alcance reducido necesite todas las optimizaciones históricas, pero sus limitaciones deben declararse.

### Tabla final de priorización

| Prioridad | Hallazgo | Módulo | Dificultad | Riesgo | Recomendación |
| --- | --- | --- | --- | --- | --- |
| P0 · CRÍTICO | C01 · JWT cambia de identidad | M01 | Media | Alto | ID inmutable y revocación de formato previo |
| P0 · CRÍTICO | C02 · Producto gratuito manipulando entrada | M05/M07/M09 | Media | Alto | Validar combinación y filas de menú en servidor |
| P0 · CRÍTICO | C03 · Stock perdido por edición concurrente | M03/M04 | Media | Alto | Coordinar todos los escritores del insumo |
| P0 · CRÍTICO | C04 · Conversión reescribe historia | M03/M04 | Media | Alto | Impedir cambio con historia o preservar snapshot |
| P0 · CRÍTICO | C05 · Recepción parcial repetible | M03/M04 | Media | Alto | Operación única persistida y contenido comprobado |
| P0 · CRÍTICO | C06 · Movimiento de caja duplicable | M09/M10 | Media | Alto | Idempotencia y separar confirmación de recarga |
| P0 · CRÍTICO | C07 · Carreras de turno y cierre compensatorio | M02/M06/M09 | Alta | Alto | Exclusión común y revalidación de pendientes |
| P0 · CRÍTICO | C08 · Cancelación/edición compite con recepción | M03/M04 | Media | Alto | Mismo bloqueo de compra y pruebas de carrera |
| P0 · CRÍTICO | C09 · Dependencias vulnerables aplicables | Transversal | Media | Medio | Actualización compatible y regresión |
| P0 · CRÍTICO | C10 · Datos persisten entre usuarios | M01/M06/M07 | Media | Medio | Limpiar estado y descartar trabajo de sesión anterior |
| P1 · IMPORTANTE | I01 · Build de entrega falla | Frontend/M01 | Baja | Bajo | Ajustar estilos/budgets con evidencia |
| P1 · IMPORTANTE | I02 · Función temporal/API incoherentes | M01/M02 | Media | Alto | Política operativa efectiva sin conceder administración |
| P1 · IMPORTANTE | I03 · Índice limita cajas por turno | M09/M10/SQL | Baja | Medio | Migración nueva, conservando unicidad por usuario |
| P1 · IMPORTANTE | I04 · Elegibilidad obsoleta | M03/M05/M07 | Media | Medio | Revalidar actividad/ámbito/pendientes al operar |
| P1 · IMPORTANTE | I05 · Carta sin invalidación completa | M05/M07 | Baja | Medio | Evento tras commit de cambios relevantes |
| P2 · IMPORTANTE | I06 · Consultas por elemento | M01/M07/M09 | Media | Medio | Medir y cargar por lotes/proyección |
| P2 · IMPORTANTE | I07 · Analítica histórica voluminosa | M11/M12 | Media | Medio | Agregar SQL y pedir detalle por separado |
| P2 · IMPORTANTE | I08 · Recargas amplias por evento | M06–M10 | Media | Medio | Agrupar invalidaciones, preservar cola de escritura |
| P2 · IMPORTANTE | I09 · Historial/listados sin páginas reales | M03/M04/M05 | Media | Medio | Paginación backend de historia y DTO ligero |
| P1 · IMPORTANTE | I10 · Búsqueda con respuestas fuera de orden | M04 | Baja | Bajo | Cancelación/revisión y separación del catálogo |
| P1 · IMPORTANTE | I11 · Error oculto/logout transitorio | M01/M03/M04 | Media | Medio | Diferenciar indisponibilidad y sesión inválida |
| P2 · IMPORTANTE | I12 · GET con escrituras | M02/M05 | Media | Alto | Mantenimiento explícito fuera de lecturas |
| P1 · IMPORTANTE | I13 · Precisión/límites/errores distintos | Transversal | Media | Medio | Alinear DTO/formulario/SQL y respuestas 400 |
| P1 · IMPORTANTE | I14 · Integración no aislada/carreras sin probar | Pruebas | Media | Bajo | SQL desechable y regresiones de integridad |
| P1 · IMPORTANTE | I15 · Script libera mesas sin saldo | M06/M09 | Baja | Bajo | Restringir a prueba y retirar uso operativo |
| P1 · IMPORTANTE | I16 · Guías/operación de entrega incompletas | Documentación | Media | Bajo | Actualizar y ensayar instalación/restauración |
| P2 · IMPORTANTE | I17 · Contratos ligados a vista | Frontend | Media | Medio | Extraer dominio estable de forma incremental |
| P1 · IMPORTANTE | I18 · Definiciones KPI discrepantes | M04/M12 | Baja | Medio | Precisar criterio y casos de referencia |
| P1 · IMPORTANTE | I19 · Zona ignora para llevar/historia | M02/M06/M08 | Media | Medio | Validar trabajo afiliado y conservar historia |
| P1 · IMPORTANTE | I20 · Inventario de consumo pendiente | M04 | Alta | Alto | Aceptar alcance parcial o completar flujo aprobado |
| P3 · MEJORA | M01 · Semántica visual de estados | UI/M06/M08 | Media | Medio | Tokens y variantes concretos |
| P3 · MEJORA | M02 · Foco/cierre de diálogo | UI | Media | Medio | Reforzar componente existente |
| P3 · MEJORA | M03 · Controles táctiles pequeños | Mesero | Baja | Bajo | Ampliar área efectiva localizada |
| P3 · MEJORA | M04 · Fullscreen tablet | Cocina | Baja | Bajo | Columnas intermedias y comprobación visual |
| P3 · MEJORA | M05 · Reutilización de pequeñas piezas | UI | Media | Bajo | Nombre/iniciales y estados de carga |
| P3 · MEJORA | M06 · CSS global de todos los roles | Frontend | Media | Medio | Medir y diferir estilos exclusivos |
| P3 · MEJORA | M07 · Candidatos sin consumidor | Limpieza | Baja | Medio | Revisar y retirar selectivamente en otra tarea |
| P3 · MEJORA | M08 · JPEG estáticos no referidos | Archivos/frontend | Baja | Bajo | Confirmar consumidores externos y separar |
| P3 · MEJORA | M09 · Conciliación de archivos | M05 | Baja | Medio | Informe de lectura antes de limpiar |
| P3 · MEJORA | M10 · Límites tardíos en formulario | M01/UI | Baja | Bajo | Alinear validaciones y mensajes |
| CONSERVAR · NO TOCAR | N01 · Monolito/stack local | Arquitectura | Alta | Alto | Mantener arquitectura oficial |
| CONSERVAR · NO TOCAR | N02 · Núcleo MFA | M01 | Alta | Alto | Correcciones puntuales, sin reescritura |
| CONSERVAR · NO TOCAR | N03 · Cobro/snapshot/idempotencia | M09/M10 | Alta | Alto | Conservar invariantes existentes |
| CONSERVAR · NO TOCAR | N04 · Migraciones integradas/FK | SQL | Alta | Alto | Solo cambios mediante migración futura |
| CONSERVAR · NO TOCAR | N05 · Invalidaciones tras commit | Tiempo real | Media | Alto | Mejorar alcance, conservar contrato sin datos sensibles |
| CONSERVAR · NO TOCAR | N06 · Primitivas Angular compartidas | Frontend | Alta | Alto | Evitar nuevas capas generales |
| CONSERVAR · NO TOCAR | N07 · Reflexión/estados/fixtures | JPA/SQL/pruebas | Media | Alto | No borrar por conteos de referencias/filas |
| CONSERVAR · NO TOCAR | N08 · Alcance descartado/simulado | Producto/docs | Alta | Alto | No reactivar propuestas como parte de limpieza |
