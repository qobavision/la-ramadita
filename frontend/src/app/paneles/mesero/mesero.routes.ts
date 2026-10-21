import { Routes } from '@angular/router';
import { rutasPanel } from '../../core/layout/panel-layout/panel.routes';
import { MeseroAlertasPagina } from './alertas/mesero-alertas';
import { PANEL_MESERO } from './mesero.panel';
import { MeseroPedido } from './pedido/mesero-pedido';
import { MeseroPedidos } from './pedidos/mesero-pedidos';
import { MeseroSalon } from './salon/mesero-salon';

export const MESERO_ROUTES: Routes = rutasPanel(PANEL_MESERO, ['MESERO'], [
  { path: '', component: MeseroSalon, title: 'Mesas · La Ramadita' },
  { path: 'llevar', component: MeseroPedidos, title: 'Pedidos · La Ramadita' },
  { path: 'llevar/:id', component: MeseroPedido, title: 'Pedido · La Ramadita' },
  { path: 'alertas', component: MeseroAlertasPagina, title: 'Alertas · La Ramadita' },
  { path: 'mesa/:piso/:numero', component: MeseroPedido, title: 'Pedido · La Ramadita' },
]);
