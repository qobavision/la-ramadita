import { Routes } from '@angular/router';
import { rutasPanel } from '../../core/layout/panel-layout/panel.routes';
import { AdminAccesos } from './accesos/admin-accesos';
import { PANEL_ADMIN } from './admin.panel';
import { AdminControlCaja } from './control-caja/admin-control-caja';
import { AdminDashboard } from './dashboard/admin-dashboard';
import { AdminEmpleados } from './empleados/admin-empleados';
import { AdminReportes } from './reportes/admin-reportes';
import { AdminUsuarios } from './usuarios/admin-usuarios';

export const ADMIN_ROUTES: Routes = rutasPanel(PANEL_ADMIN, ['ADMINISTRADOR'], [
  {
    path: '',
    component: AdminDashboard,
    title: 'Dashboard · La Ramadita',
    data: { rotulo: 'Análisis', seccion: 'Dashboard' },
  },
  {
    path: 'empleados',
    component: AdminEmpleados,
    title: 'Empleados · La Ramadita',
    data: { rotulo: 'Personal', seccion: 'Empleados' },
  },
  {
    path: 'usuarios',
    component: AdminUsuarios,
    title: 'Usuarios y accesos · La Ramadita',
    data: { rotulo: 'Personal', seccion: 'Usuarios y accesos' },
  },
  {
    path: 'reportes',
    component: AdminReportes,
    title: 'Reportes · La Ramadita',
    data: { rotulo: 'Análisis', seccion: 'Reportes' },
  },
  {
    path: 'control-caja',
    component: AdminControlCaja,
    title: 'Control de caja · La Ramadita',
    data: { rotulo: 'Caja', seccion: 'Control de caja' },
  },
  {
    path: 'accesos',
    component: AdminAccesos,
    title: 'Accesos operativos · La Ramadita',
    data: { rotulo: 'Operación', seccion: 'Accesos operativos' },
  },
]);
