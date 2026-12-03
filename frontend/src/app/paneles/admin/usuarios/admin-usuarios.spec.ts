import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AdminUsuarios } from './admin-usuarios';
describe('estado y restablecimiento de 2FA en Usuarios', () => {
  it('muestra el estado y exige confirmar el restablecimiento sin mostrar secretos', () => {
    TestBed.configureTestingModule({ imports: [AdminUsuarios], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(AdminUsuarios), http = TestBed.inject(HttpTestingController);
    const usuario = { id: 7, empleadoId: 7, username: 'mozo', nombre: 'Ana', apellido: 'Prueba',
      rol: 'MESERO', activo: true, archivado: false, mfaActivo: true, fechaUltimoAcceso: null,
      empleado: { id: 7, nombres: 'Ana', apellidos: 'Prueba', dni: null, correoPersonal: null, cargo: 'Mesero', activo: true } };
    http.expectOne(environment.apiUrl + '/empleados').flush([]);
    http.expectOne(environment.apiUrl + '/usuarios').flush([usuario]); fixture.detectChanges();
    const elemento: HTMLElement = fixture.nativeElement;
    expect(elemento.querySelector('thead')?.textContent).toContain('2FA');
    elemento.querySelector<HTMLButtonElement>('button[title="Restablecer 2FA"]')!.click(); fixture.detectChanges();
    expect(elemento.querySelector('app-dialogo')?.textContent).toContain('se invalidarán sus sesiones');
    http.expectNone(environment.apiUrl + '/usuarios/7/mfa/restablecer');
    [...elemento.querySelectorAll<HTMLButtonElement>('app-dialogo button')].find(b => b.textContent?.trim() === 'Restablecer 2FA')!.click();
    const req = http.expectOne(environment.apiUrl + '/usuarios/7/mfa/restablecer');
    expect(req.request.method).toBe('PATCH'); req.flush({ ...usuario, mfaActivo: false });
    http.expectOne(environment.apiUrl + '/empleados').flush([]);
    http.expectOne(environment.apiUrl + '/usuarios').flush([{ ...usuario, mfaActivo: false }]); fixture.detectChanges();
    expect(elemento.textContent).toContain('Pendiente'); http.verify();
  });
});

