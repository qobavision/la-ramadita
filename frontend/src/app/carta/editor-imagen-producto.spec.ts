import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { EditorImagenProducto, MAX_IMAGEN_BYTES, validarArchivoImagen } from './editor-imagen-producto';
import { urlImagenProducto } from './imagenes-producto.service';

class ImagenPrueba {
  static ultima: ImagenPrueba;
  naturalWidth = 800; naturalHeight = 800;
  onload?: () => void; onerror?: () => void;
  constructor() { ImagenPrueba.ultima = this; }
  set src(_: string) {}
}
describe('editor de imagen real', () => {
  const base = environment.apiUrl;
  let http: HttpTestingController;
  beforeEach(() => {
    vi.stubGlobal('Image', ImagenPrueba);
    vi.stubGlobal('URL', Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:previa'), revokeObjectURL: vi.fn(),
    }));
    TestBed.configureTestingModule({ imports: [EditorImagenProducto], providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { http.verify(); vi.unstubAllGlobals(); });
  function abrir() {
    const fixture = TestBed.createComponent(EditorImagenProducto);
    fixture.componentRef.setInput('imagen', base + '/productos/imagenes/anterior.jpg');
    fixture.detectChanges();
    return fixture;
  }
  function elegir(fixture: ReturnType<typeof abrir>, archivo = new File(['png'], 'foto.png', { type: 'image/png' })) {
    const input = fixture.nativeElement.querySelector('input[type=file]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { configurable: true, value: [archivo] });
    input.dispatchEvent(new Event('change')); return archivo;
  }
  it('comprueba formatos, peso y una URL relativa al backend configurado', () => {
    expect(validarArchivoImagen(new File([new Uint8Array(MAX_IMAGEN_BYTES + 1)], 'x.png', { type: 'image/png' }))).toContain('1 MB');
    expect(validarArchivoImagen(new File(['<svg/>'], 'x.svg', { type: 'image/svg+xml' }))).toContain('WebP');
    expect(urlImagenProducto('/productos/imagenes/x.jpg')).toBe(base + '/productos/imagenes/x.jpg');
    expect(urlImagenProducto(null)).toBeUndefined();
  });
  it('previsualiza y sube el archivo como multipart solo al guardar', () => {
    const fixture = abrir(), archivo = elegir(fixture);
    expect(fixture.componentInstance.comprobar()).toContain('Espera');
    ImagenPrueba.ultima.onload?.(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')?.src).toBe('blob:previa');
    http.expectNone(base + '/productos/7/imagen');
    fixture.componentInstance.guardar(7).subscribe();
    const req = http.expectOne(base + '/productos/7/imagen');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.get('archivo')).toEqual(archivo);
    req.flush({ imagenUrl: '/productos/imagenes/nueva.jpg' }); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')?.getAttribute('src')).toBe(base + '/productos/imagenes/nueva.jpg');
    expect(URL.revokeObjectURL).toHaveBeenCalled();
  });
  it('rechaza dimensiones superiores a 1600 px sin subir nada', () => {
    const fixture = abrir(); elegir(fixture);
    ImagenPrueba.ultima.naturalWidth = 1601; ImagenPrueba.ultima.onload?.(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]')?.textContent).toContain('1600');
    expect(fixture.componentInstance.comprobar()).toBeNull();
    http.expectNone(base + '/productos/7/imagen');
  });
  it('permite reintentar una subida fallida y limpia el error al completarse', () => {
    const fixture = abrir(); elegir(fixture); ImagenPrueba.ultima.onload?.();
    fixture.componentInstance.guardar(7).subscribe({ error() {} });
    http.expectOne(base + '/productos/7/imagen').flush({ detail: 'Fallo de almacenamiento' }, { status: 503, statusText: 'Error' });
    fixture.componentInstance.guardar(7).subscribe();
    http.expectOne(base + '/productos/7/imagen').flush({ imagenUrl: '/productos/imagenes/nueva.jpg' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]')).toBeNull();
  });
  it('quitar muestra placeholder y elimina del servidor al guardar', () => {
    const fixture = abrir();
    [...fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>].find(b => b.textContent?.includes('Quitar'))!.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    fixture.componentInstance.guardar(7).subscribe();
    const req = http.expectOne(base + '/productos/7/imagen');
    expect(req.request.method).toBe('DELETE'); req.flush({ imagenUrl: null });
  });
  it('una foto opcional inválida avisa y permite guardar sin subir ni borrar', () => {
    const fixture = abrir();
    fixture.componentRef.setInput('imagen', undefined); fixture.detectChanges();
    elegir(fixture, new File(['svg'], 'x.svg', { type: 'image/svg+xml' })); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Continuar sin foto');
    expect(fixture.nativeElement.querySelector('[role=alert]')?.textContent).toContain('WebP');
    expect(fixture.componentInstance.comprobar()).toBeNull();
    fixture.componentInstance.guardar(7).subscribe();
    http.expectNone(base + '/productos/7/imagen');
  });
});
