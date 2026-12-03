import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { environment } from '../../environments/environment';

export function urlImagenProducto(ruta: string | null | undefined): string | undefined {
  return ruta?.startsWith('/productos/imagenes/') ? environment.apiUrl + ruta : undefined;
}
@Injectable({ providedIn: 'root' })
export class ImagenesProductoService {
  private readonly http = inject(HttpClient);
  guardar(id: number, archivo: File) {
    const cuerpo = new FormData();
    cuerpo.append('archivo', archivo);
    return this.http.put<{ imagenUrl: string }>(environment.apiUrl + '/productos/' + id + '/imagen', cuerpo)
      .pipe(map(r => urlImagenProducto(r.imagenUrl)));
  }
  eliminar(id: number) {
    return this.http.delete<{ imagenUrl: null }>(environment.apiUrl + '/productos/' + id + '/imagen')
      .pipe(map(() => undefined));
  }
}

