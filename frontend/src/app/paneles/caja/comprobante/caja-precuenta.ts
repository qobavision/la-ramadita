import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { fechaCaja, horaCaja, PrecuentaCaja, soles } from '../datos/caja.models';

@Component({
  selector: 'app-caja-precuenta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="cj-boleta" aria-label="Precuenta">
      <header>
        <span class="cj-boleta__marca">LA RAMADITA</span>
        <p>{{ precuenta().unidad }}</p>
        <span class="cj-boleta__tipo">PRECUENTA</span>
        <b>{{
          precuenta().cuenta.mesa
            ? 'Mesa ' + precuenta().cuenta.mesa
            : 'Para llevar · ' + precuenta().cuenta.cliente
        }}</b>
      </header>
      <dl>
        <div>
          <dt>Fecha</dt>
          <dd>{{ fecha(precuenta().fecha) }} · {{ hora(precuenta().fecha) }}</dd>
        </div>
        <div>
          <dt>Cuenta</dt>
          <dd>{{ precuenta().cuenta.codigo }}</dd>
        </div>
        <div>
          <dt>Zona</dt>
          <dd>{{ precuenta().cuenta.zona }}</dd>
        </div>
        <div>
          <dt>Mesero</dt>
          <dd>{{ precuenta().cuenta.mesero }}</dd>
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
          @for (p of precuenta().cuenta.productos; track p.id) {
            <tr>
              <td>
                {{ p.cantidad }} × {{ p.nombre }}<small>{{ dinero(p.precio) }} c/u</small>
              </td>
              <td>{{ dinero(p.precio * p.cantidad) }}</td>
            </tr>
          }
        </tbody>
      </table>
      @if (precuenta().pagado > 0) {
        <div class="cj-boleta__impuestos">
          <span
            >Consumo total <b>{{ dinero(precuenta().total) }}</b></span
          >
          <span
            >Productos ya pagados <b>− {{ dinero(precuenta().pagado) }}</b></span
          >
        </div>
      }
      <div class="cj-boleta__total">
        <span>TOTAL POR PAGAR</span><b>{{ dinero(precuenta().saldo) }}</b>
      </div>
      <footer>
        Acércate a caja para realizar tu pago.<small>No es un comprobante de pago.</small>
      </footer>
    </article>
  `,
})
export class CajaPrecuenta {
  readonly precuenta = input.required<PrecuentaCaja>();
  protected readonly dinero = soles;
  protected readonly fecha = fechaCaja;
  protected readonly hora = horaCaja;
}
