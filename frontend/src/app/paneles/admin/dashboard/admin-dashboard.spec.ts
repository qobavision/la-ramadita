import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { PedidosTiempoReal } from '../../../pedidos/pedidos-tiempo-real';
import { sinDatos, soles } from '../analitica/admin-datos';
import { AdminDashboard } from './admin-dashboard';

describe('Dashboard conectado a API', () => {
  const cambios = new Subject<void>();
  function abrir() {
    TestBed.configureTestingModule({ imports: [AdminDashboard], providers: [
      provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: PedidosTiempoReal, useValue: { cambios, activar() {} } },
    ] });
    const fixture = TestBed.createComponent(AdminDashboard); fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    return { fixture, http, elemento: fixture.nativeElement as HTMLElement };
  }
  it('solicita fechas y ambos negocios y muestra ceros cuando SQL no tiene datos', () => {
    const { fixture, http, elemento } = abrir();
    const req = http.expectOne(r => r.url.endsWith('/admin/analitica'));
    expect(req.request.params.get('unidad')).toBe('consolidado');
    expect(req.request.params.has('compararDesde')).toBe(true);
    req.flush(sinDatos()); fixture.detectChanges();
    expect(elemento.querySelector('app-kpis-admin')?.textContent).toContain(soles(0));
    expect(elemento.querySelector('.ad-issues')?.textContent).toContain('0 cuentas por cobrar');
    expect(elemento.querySelector('.ad-issues')?.textContent).toContain('0 insumos');
    expect(elemento.querySelector('app-hora-pico')?.textContent).toContain('Sin ocupación registrada');
    expect(elemento.querySelector('a.ad-link')?.getAttribute('href')).toContain('vista=dia');
    http.verify();
  });
  it('muestra errores de conexión y permite reintentar sin datos ficticios', () => {
    const { fixture, http, elemento } = abrir();
    http.expectOne(r => r.url.endsWith('/admin/analitica')).flush({ detail: 'SQL no disponible' }, { status: 503, statusText: 'Error' });
    fixture.detectChanges();
    expect(elemento.querySelector('[role="alert"]')?.textContent).toContain('SQL no disponible');
    [...elemento.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent?.includes('Reintentar'))!.click();
    fixture.detectChanges();
    http.expectOne(r => r.url.endsWith('/admin/analitica')).flush(sinDatos());
    fixture.detectChanges(); http.verify();
  });
  it('cambia unidad y rango sin comparar fechas personalizadas', () => {
    const { fixture, http, elemento } = abrir();
    http.expectOne(r => r.url.endsWith('/admin/analitica')).flush(sinDatos());
    [...elemento.querySelectorAll<HTMLButtonElement>('app-segmento[aria-label="Unidad de negocio"] button')].find(b => b.textContent?.trim() === 'Pollería')!.click();
    [...elemento.querySelectorAll<HTMLButtonElement>('app-segmento[aria-label="Periodo"] button')].find(b => b.textContent?.includes('Rango personalizado'))!.click();
    fixture.detectChanges();
    const req = http.expectOne(r => r.url.endsWith('/admin/analitica'));
    expect(req.request.params.get('unidad')).toBe('polleria');
    expect(req.request.params.has('compararDesde')).toBe(false);
    req.flush(sinDatos()); fixture.detectChanges();
    expect(elemento.querySelectorAll('.ad-kpi__change')).toHaveLength(0);
    http.verify();
  });
});
