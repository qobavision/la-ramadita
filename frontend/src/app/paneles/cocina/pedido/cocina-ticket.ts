import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Icono } from '../../../shared/ui/icono/icono';
import {
  agruparPlatosCocina,
  nombrePedido,
  PedidoCocina,
  pedidoEnProceso,
  pedidoListo,
  platosPendientes,
  tiempoEspera,
} from '../datos/cocina.models';

@Component({
  selector: 'app-cocina-ticket',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono],
  templateUrl: './cocina-ticket.html',
})
export class CocinaTicket {
  readonly pedido = input.required<PedidoCocina>();
  readonly ahora = input.required<number>();
  readonly prepararPlato = output<number>();
  readonly prepararPedido = output<void>();
  readonly iniciarPreparacion = output<void>();
  readonly ocupado = input(false);
  protected readonly enPreparacion = computed(() => this.pedido().estado === 'EN_PREPARACION');
  protected readonly enProceso = computed(() => pedidoEnProceso(this.pedido()));
  protected readonly nombre = computed(() => nombrePedido(this.pedido()));
  protected readonly listo = computed(() => pedidoListo(this.pedido()));
  protected readonly pendientes = computed(() => platosPendientes(this.pedido()));
  protected readonly espera = computed(() => tiempoEspera(this.pedido(), this.ahora()));
  protected readonly platos = computed(() => agruparPlatosCocina(this.pedido().platos));
}
