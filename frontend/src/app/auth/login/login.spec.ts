import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth.service';
import { Login } from './login';
const base = environment.apiUrl;
const usuario = { id: 7, username: 'mozo', nombre: 'Ana', apellido: 'Prueba', rol: 'MESERO',
  rolNombre: 'MESERO', funcionActual: 'MESERO', activo: true, mfaActivo: true, fechaCreacion: '2026-11-09' };
describe('login obligatorio con segundo factor', () => {
  beforeEach(() => { sessionStorage.clear(); TestBed.configureTestingModule({ imports: [Login],
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] }); });
  afterEach(() => { TestBed.inject(HttpTestingController).verify(); sessionStorage.clear(); });
  function abrir() {
    const fixture = TestBed.createComponent(Login); fixture.detectChanges();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.componentInstance.formulario.setValue({ username: 'mozo', password: 'password-solo-pruebas' });
    fixture.componentInstance.ingresar();
    return { fixture, navegar, http: TestBed.inject(HttpTestingController), auth: TestBed.inject(AuthService) };
  }
  function paso(estado: 'CONFIGURAR_2FA' | 'VERIFICAR_2FA') {
    return {
      estado,
      desafio: 'desafio-solo-pruebas',
      expiraEn: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      qr: estado === 'CONFIGURAR_2FA' ? 'data:image/png;base64,cXItcHJ1EWJh' : null,
      claveManual: estado === 'CONFIGURAR_2FA' ? 'CLAVE-SOLO-PRUEBA' : null,
    };
  }
  it('la contraseña solo muestra QR y no guarda JWT ni permite entrar', () => {
    const { fixture, http, auth, navegar } = abrir();
    http.expectOne(base + '/auth/login').flush(paso('CONFIGURAR_2FA')); fixture.detectChanges();
    expect(auth.token).toBeNull(); expect(auth.autenticado()).toBe(false); expect(navegar).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.login__qr')).not.toBeNull();
    expect(fixture.componentInstance.formulario.controls.password.value).toBe('');
    expect(sessionStorage.getItem('la-ramadita.token')).toBeNull();
  });
  it('activa 2FA y muestra los códigos antes de continuar al panel', () => {
    const { fixture, http, auth, navegar } = abrir();
    http.expectOne(base + '/auth/login').flush(paso('CONFIGURAR_2FA')); fixture.detectChanges();
    fixture.componentInstance.codigo.setValue('123456'); fixture.componentInstance.verificar();
    const req = http.expectOne(base + '/auth/mfa/verificar');
    expect(req.request.body).toMatchObject({ codigo: '123456', recuperacion: false });
    expect(auth.token).toBeNull();
    req.flush({ token: 'jwt-solo-pruebas', tipo: 'Bearer', expiraEn: '', usuario, codigosRecuperacion: ['ABCD-EFGH-IJKL-MNOP'] });
    fixture.detectChanges();
    expect(auth.token).toBe('jwt-solo-pruebas'); expect(navegar).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('ABCD-EFGH-IJKL-MNOP');
    fixture.componentInstance.entrar();
    expect(navegar).toHaveBeenCalledWith('/mesero');
  });
  it('un código incorrecto conserva el paso y sigue sin sesión', () => {
    const { fixture, http, auth, navegar } = abrir();
    http.expectOne(base + '/auth/login').flush(paso('VERIFICAR_2FA')); fixture.detectChanges();
    fixture.componentInstance.codigo.setValue('654321'); fixture.componentInstance.verificar();
    http.expectOne(base + '/auth/mfa/verificar').flush({ detail: 'Código incorrecto o ya utilizado.' }, { status: 401, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Código incorrecto');
    expect(auth.token).toBeNull(); expect(navegar).not.toHaveBeenCalled();
    expect(fixture.componentInstance.pasoMfa()).not.toBeNull();
  });
  it('permite usar un código de recuperación con contraseña ya validada', () => {
    const { fixture, http, navegar } = abrir();
    http.expectOne(base + '/auth/login').flush(paso('VERIFICAR_2FA')); fixture.detectChanges();
    fixture.componentInstance.alternarRecuperacion(); fixture.componentInstance.codigo.setValue('ABCD-EFGH-IJKL-MNOP');
    fixture.componentInstance.verificar();
    const req = http.expectOne(base + '/auth/mfa/verificar');
    expect(req.request.body.recuperacion).toBe(true);
    req.flush({ token: 'jwt-solo-pruebas', tipo: 'Bearer', expiraEn: '', usuario, codigosRecuperacion: [] });
    expect(navegar).toHaveBeenCalledWith('/mesero');
  });
});

