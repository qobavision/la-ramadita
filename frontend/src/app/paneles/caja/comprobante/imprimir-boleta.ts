import {
  BoletaCaja,
  CuentaCaja,
  fechaCaja,
  horaCaja,
  PrecuentaCaja,
  soles,
} from '../datos/caja.models';

function escapar(valor: string): string {
  return valor.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}
const linea = (nombre: string, importe: number) =>
  `<p>${escapar(nombre)} <b>${soles(importe)}</b></p>`;
function productos(cuenta: CuentaCaja): string {
  return `<table><thead><tr><th>Cant. / Descripción</th><th>Importe</th></tr></thead><tbody>${cuenta.productos
    .map(
      (p) =>
        `<tr><td>${p.cantidad} × ${escapar(p.nombre)}<br><small>${soles(p.precio)} c/u</small></td><td>${soles(p.cantidad * p.precio)}</td></tr>`,
    )
    .join('')}</tbody></table>`;
}
/** Copia independiente de 80 mm; sin sidebar ni datos de otras cuentas. */
function imprimirDocumento(titulo: string, cuerpo: string): void {
  const marco = document.createElement('iframe');
  marco.title = 'Imprimir ' + titulo;
  marco.setAttribute('aria-hidden', 'true');
  marco.style.cssText = 'position:fixed;width:0;height:0;border:0;';
  marco.srcdoc = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapar(titulo)}</title><style>
    @page{size:80mm auto;margin:5mm}body{font:12px monospace;max-width:70mm;margin:auto;color:#111}h1{text-align:center;font-size:20px}header,footer{text-align:center}small{font-size:10px}table{width:100%;border-collapse:collapse;margin:14px 0}td,th{padding:6px 0;vertical-align:top;text-align:left}td:last-child,th:last-child{text-align:right;white-space:nowrap}section{border-top:1px dashed;padding:10px 0}p{margin:6px 0;display:flow-root}p b{float:right}.total{font-size:16px}
    </style></head><body>${cuerpo}</body></html>`;
  marco.onload = () => {
    const ventana = marco.contentWindow;
    if (!ventana) {
      marco.remove();
      return;
    }
    ventana.onafterprint = () => marco.remove();
    ventana.focus();
    ventana.print();
    setTimeout(() => marco.remove(), 60_000);
  };
  document.body.appendChild(marco);
}

export function imprimirBoleta(boleta: BoletaCaja): void {
  const pagos = boleta.pagos
    .map(
      (p) =>
        p.partes.map((parte) => linea(parte.metodo, parte.importe)).join('') +
        (p.recibido ? linea('Recibido en efectivo', p.recibido) + linea('Vuelto', p.vuelto) : ''),
    )
    .join('');
  imprimirDocumento(
    boleta.numero,
    `<header><h1>LA RAMADITA</h1><p>${escapar(boleta.unidad)}</p><h3>BOLETA DE VENTA</h3><p>${escapar(boleta.numero)}</p></header>
    <section><p>${fechaCaja(boleta.fecha)} ${horaCaja(boleta.fecha)}</p><p>${boleta.cuenta.mesa ? 'Mesa ' + escapar(boleta.cuenta.mesa) : 'Para llevar'} · ${escapar(boleta.cuenta.codigo)}</p><p>Cliente: ${escapar(boleta.cliente)}</p>${boleta.documento ? `<p>DNI: ${escapar(boleta.documento)}</p>` : ''}<p>Cajero: ${escapar(boleta.cajero)}</p></section>
    ${productos(boleta.cuenta)}<section>${linea('Op. gravada', boleta.baseImponible)}${linea('IGV e IPM (' + boleta.tasaImpuesto / 100 + '%)', boleta.impuesto)}<div class="total">${linea('TOTAL PAGADO', boleta.total)}</div></section><section>${pagos}</section><footer>¡Gracias por tu visita!</footer>`,
  );
}

export function imprimirPrecuenta(precuenta: PrecuentaCaja): void {
  const c = precuenta.cuenta;
  imprimirDocumento(
    'Precuenta ' + c.codigo,
    `<header><h1>LA RAMADITA</h1><p>${escapar(precuenta.unidad)}</p><h3>PRECUENTA</h3><p>${c.mesa ? 'Mesa ' + escapar(c.mesa) : 'Para llevar · ' + escapar(c.cliente)}</p></header>
    <section><p>${fechaCaja(precuenta.fecha)} ${horaCaja(precuenta.fecha)}</p><p>Cuenta ${escapar(c.codigo)} · ${escapar(c.zona)}</p><p>Mesero: ${escapar(c.mesero)}</p></section>${productos(c)}
    <section>${precuenta.pagado ? linea('Consumo total', precuenta.total) + linea('Productos ya pagados', precuenta.pagado) : ''}<div class="total">${linea('TOTAL POR PAGAR', precuenta.saldo)}</div></section><footer>Acércate a caja para realizar tu pago.<p><small>No es un comprobante de pago.</small></p></footer>`,
  );
}
