import { TestBed } from '@angular/core/testing';
import { FotoProducto } from './foto-producto';
describe('foto de producto', () => {
  it('usa placeholder al faltar la foto o fallar la descarga y permite otra URL', () => {
    const fixture = TestBed.createComponent(FotoProducto); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    fixture.componentRef.setInput('src', '/api/v1/productos/imagenes/primera.jpg'); fixture.detectChanges();
    fixture.nativeElement.querySelector('img').dispatchEvent(new Event('error')); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    fixture.componentRef.setInput('src', '/api/v1/productos/imagenes/segunda.jpg'); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')).not.toBeNull();
  });
});
