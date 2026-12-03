import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { BoletaCaja, fechaCaja, horaCaja, soles } from '../datos/caja.models';

@Component({
  selector: 'app-caja-boleta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="cj-boleta" aria-label="Boleta de venta">
      <header>
        <span class="cj-boleta__marca">LA RAMADITA</span>
        <p>Restaurante y pollería</p>
        <span class="cj-boleta__tipo">BOLETA DE VENTA</span><b>{{ boleta().numero }}</b>
      </header>
      <dl>
        <div>
          <dt>Unidad</dt>
          <dd>{{ boleta().unidad }}</dd>
        </div>
        <div>
          <dt>Emisión</dt>
          <dd>{{ fecha(boleta().fecha) }} · {{ hora(boleta().fecha) }}</dd>
        </div>
        <div>
          <dt>Atención</dt>
          <dd>
            {{ boleta().cuenta.mesa ? 'Mesa ' + boleta().cuenta.mesa : 'Para llevar' }} ·
            {{ boleta().cuenta.codigo }}
          </dd>
        </div>
        <div>
          <dt>Cliente</dt>
          <dd>{{ boleta().cliente }}</dd>
        </div>
        @if (boleta().documento) {
          <div>
            <dt>DNI</dt>
            <dd>{{ boleta().documento }}</dd>
          </div>
        }
        <div>
          <dt>Cajero</dt>
          <dd>{{ boleta().cajero }}</dd>
        </div>
      </dl>
      <table>
        <thead>
          <tr>
            <th>Cant. / Descripción</th>
            <th>Importe</th>
          </tr>
        </thead>
        <tbody>
          @for (p of boleta().cuenta.productos; track p.id) {
            <tr>
              <td>
                {{ p.cantidad }} × {{ p.nombre }}<small>{{ dinero(p.precio) }} c/u</small>
              </td>
              <td>{{ dinero(p.precio * p.cantidad) }}</td>
            </tr>
          }
        </tbody>
      </table>
      <div class="cj-boleta__impuestos">
        <span
          >Op. gravada <b>{{ dinero(boleta().baseImponible) }}</b></span
        >
        <span
          >IGV e IPM ({{ boleta().tasaImpuesto / 100 }}%)
          <b>{{ dinero(boleta().impuesto) }}</b></span
        >
      </div>
      <div class="cj-boleta__total">
        <span>TOTAL PAGADO</span><b>{{ dinero(boleta().total) }}</b>
      </div>
      <div class="cj-boleta__pagos">
        @for (pago of boleta().pagos; track pago.id) {
          @for (parte of pago.partes; track $index) {
            <div>
              <span>{{ parte.metodo }}</span
              ><b>{{ dinero(parte.importe) }}</b>
            </div>
          }
          @if (pago.recibido > 0) {
            <div>
              <span>Recibido en efectivo</span><span>{{ dinero(pago.recibido) }}</span>
            </div>
          }
          @if (pago.vuelto > 0) {
            <div>
              <span>Vuelto en efectivo</span><span>{{ dinero(pago.vuelto) }}</span>
            </div>
          }
        }
      </div>
      <footer>¡Gracias por tu visita!</footer>
    </article>
  `,
})
export class CajaBoleta {
  readonly boleta = input.required<BoletaCaja>();
  protected readonly dinero = soles;
  protected readonly fecha = fechaCaja;
  protected readonly hora = horaCaja;
}
