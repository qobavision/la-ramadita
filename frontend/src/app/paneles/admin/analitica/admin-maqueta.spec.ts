import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Type } from '@angular/core';
import { Subject } from 'rxjs';
import { PedidosTiempoReal } from '../../../pedidos/pedidos-tiempo-real';
import { AdminReportes } from '../reportes/admin-reportes';
import { AdminControlCaja, resultadoGrupo } from '../control-caja/admin-control-caja';
import { sinDatos, soles } from './admin-datos';

describe('Reportes y caja con consultas reales', () => {
  function abrir<T>(tipo: Type<T>) {
    TestBed.configureTestingModule({ imports: [tipo], providers: [provideHttpClient(), provideHttpClientTesting(),
      { provide: PedidosTiempoReal, useValue: { cambios: new Subject<void>(), activar() {} } }] });
    const fixture = TestBed.createComponent(tipo); fixture.detectChanges();
    return { fixture, http: TestBed.inject(HttpTestingController), elemento: fixture.nativeElement as HTMLElement };
  }
  it('Reportes presenta vacío cuando no hay productos pagados', () => {
    const { fixture, http, elemento } = abrir(AdminReportes);
    http.expectOne(r => r.url.endsWith('/admin/analitica')).flush(sinDatos()); fixture.detectChanges();
    expect(elemento.textContent).toContain('No hay productos vendidos');
    expect(elemento.textContent).not.toMatch(/simulados|Vista de muestra/);
    http.verify();
  });
  it('Caja usa la recaudación real y los medios incluso sin cuentas cerradas', () => {
    const { fixture, http, elemento } = abrir(AdminControlCaja);
    http.expectOne(r => r.url.endsWith('/admin/analitica')).flush({ ...sinDatos(), recaudado: 2600, metodos: [{ etiqueta: 'Yape', valor: 2600 }] });
    fixture.detectChanges();
    expect(elemento.querySelector('app-kpis-admin')?.textContent).toContain(soles(2600));
    expect(elemento.textContent).toContain('No hay cajas que coincidan');
    http.verify();
  });
  it('no compensa faltantes con sobrantes', () => {
    expect(resultadoGrupo([{ diferencia: -1500 }, { diferencia: 1500 }]).texto).toBe('Con diferencia');
    expect(resultadoGrupo([{ diferencia: 0 }]).texto).toBe('✓ Cuadró');
  });
});
