import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { computed, effect, inject, signal, Signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PedidosTiempoReal } from '../../../pedidos/pedidos-tiempo-real';
import { Periodo, UnidadFiltro } from '../../../shared/ui/filtros-consulta/filtros-consulta';
import { referenciaDashboard } from '../dashboard/dashboard-comparacion';
import { AnaliticaAdmin, hoyLima, rangoDe, sinDatos } from './admin-datos';

/** Una instancia por pantalla: cancela filtros anteriores y se invalida por el socket existente. */
export function crearConsultaAdmin(periodo: Signal<Periodo>, unidad: Signal<UnidadFiltro>,
    desde: Signal<string>, hasta: Signal<string>, dashboard = false) {
  const http = inject(HttpClient);
  const eventos = inject(PedidosTiempoReal);
  const respuesta = signal(sinDatos());
  const cargando = signal(false);
  const error = signal('');
  const revision = signal(0);
  const dia = signal(hoyLima());
  eventos.cambios.pipe(debounceTime(250), takeUntilDestroyed()).subscribe(() => revision.update(v => v + 1));
  eventos.activar();
  effect((limpiar) => {
    const reloj = setInterval(() => dia.set(hoyLima()), 60_000);
    limpiar(() => clearInterval(reloj));
  });
  const rango = computed(() => {
    dia();
    const r = rangoDe(periodo(), desde(), hasta());
    return dashboard ? referenciaDashboard(periodo(), r) : r;
  });
  effect((limpiar) => {
    revision();
    const r = rango();
    const negocio = unidad();
    respuesta.set(sinDatos());
    error.set('');
    if (r.error) { cargando.set(false); return; }
    let params = new HttpParams().set('desde', r.inicio).set('hasta', r.fin).set('unidad', negocio);
    if (periodo() !== 'rango') params = params.set('compararDesde', r.anteriorInicio).set('compararHasta', r.anteriorFin);
    cargando.set(true);
    const peticion = http.get<AnaliticaAdmin>(environment.apiUrl + '/admin/analitica', { params }).subscribe({
      next: (d) => { respuesta.set(d); cargando.set(false); },
      error: (e: HttpErrorResponse) => {
        error.set(e.error?.detail ?? 'No se pudo consultar la información. Intenta nuevamente.');
        cargando.set(false);
      },
    });
    limpiar(() => peticion.unsubscribe());
  });
  const datos = computed(() => {
    const d = respuesta();
    const total = d.ventas.reduce((s, v) => s + v.total, 0);
    const totalAnterior = d.anteriores.reduce((s, v) => s + v.total, 0);
    return { ...d, rango: rango(), total, totalAnterior,
      ticket: d.ventas.length ? Math.round(total / d.ventas.length) : 0,
      ticketAnterior: d.anteriores.length ? Math.round(totalAnterior / d.anteriores.length) : 0 };
  });
  return { datos, cargando, error, reintentar: () => revision.update(v => v + 1) };
}
