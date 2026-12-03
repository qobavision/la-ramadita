import { ConfiguracionPanel } from '../../core/layout/panel-layout/panel.config';

/** Mesas, listado de pedidos y avisos. El badge de Alertas lo pinta el layout. */
export const PANEL_MESERO: ConfiguracionPanel = {
  nombre: 'Mesas',
  eyebrow: 'Mesero',
  compacto: true,
  menu: [
    { etiqueta: 'Mesas', icono: 'mesas', ruta: '', disponible: true },
    { etiqueta: 'Pedidos', icono: 'pedidos', ruta: 'llevar', disponible: true },
    { etiqueta: 'Alertas', icono: 'campana', ruta: 'alertas', disponible: true },
  ],
};
