import { Routes } from '@angular/router';
import { rutasPanel } from '../../core/layout/panel-layout/panel.routes';
import { PANEL_SUPERVISION } from './supervision.panel';
import { SupervisionInicio } from './supervision-inicio/supervision-inicio';
import { SupervisionTurnos } from './turnos/supervision-turnos';
import { SupervisionZonas } from './zonas/supervision-zonas';
import { SupervisionCompras } from './compras/supervision-compras';
import { SupervisionInventario } from './inventario/supervision-inventario';
import { SupervisionCarta } from './carta/supervision-carta';

export const SUPERVISION_ROUTES: Routes = rutasPanel(PANEL_SUPERVISION, ['SUPERVISOR'], [
  {
    path: '',
    component: SupervisionInicio,
    title: 'Operaciones del día · La Ramadita',
    data: { rotulo: 'Dashboard', seccion: 'Operaciones del día' },
  },
  {
    path: 'turnos',
    component: SupervisionTurnos,
    title: 'Turnos y personal · La Ramadita',
    data: { rotulo: 'Configuración', seccion: 'Turnos y personal' },
  },
  {
    path: 'zonas',
    component: SupervisionZonas,
    title: 'Zonas · La Ramadita',
    data: { rotulo: 'Configuración', seccion: 'Zonas' },
  },
  { path: 'operacion', redirectTo: 'zonas' },
  {
    path: 'compras',
    component: SupervisionCompras,
    title: 'Compras y recepción · La Ramadita',
    data: { rotulo: 'Gestión', seccion: 'Compras y recepción' },
  },
  {
    path: 'inventario',
    component: SupervisionInventario,
    title: 'Inventario · La Ramadita',
    data: { rotulo: 'Gestión', seccion: 'Inventario' },
  },
  {
    path: 'productos',
    component: SupervisionCarta,
    title: 'Cartas y combos · La Ramadita',
    data: { rotulo: 'Gestión', seccion: 'Cartas y combos' },
  },
  { path: 'ventas', redirectTo: '' },
  { path: 'reportes', redirectTo: '' },
]);
