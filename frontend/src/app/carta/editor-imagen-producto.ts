import { ChangeDetectionStrategy, Component, computed, inject, input, OnDestroy, output, signal } from '@angular/core';
import { Observable, map, of, tap, throwError } from 'rxjs';
import { mensajeDeError } from '../core/errores/api-error';
import { FotoProducto } from '../shared/ui/foto-producto/foto-producto';
import { ImagenesProductoService } from './imagenes-producto.service';

export const MAX_IMAGEN_BYTES = 1024 * 1024;
export function validarArchivoImagen(archivo: File): string | null {
  if (!archivo.size) return 'La imagen está vacía.';
  if (archivo.size > MAX_IMAGEN_BYTES) return 'La imagen debe pesar como máximo 1 MB.';
  if (!/\.(webp|jpe?g|png)$/i.test(archivo.name) || !['image/webp', 'image/jpeg', 'image/png'].includes(archivo.type))
    return 'Usa una imagen WebP, JPG/JPEG o PNG.';
  return null;
}
@Component({
  selector: 'app-editor-imagen-producto',
  imports: [FotoProducto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (compacto()) {
      <div class="foto-editor foto-editor--tarjeta">
        <div class="foto-editor__tope"><strong>Foto del producto</strong><span>Opcional</span></div>
        <div class="foto-editor__fila">
          <div class="foto-editor__previa"><app-foto-producto [src]="previa()" [nombre]="nombre()" /></div>
          <p>WebP, JPG o PNG<br />Máximo 1 MB · cuadrada<br />Recomendado: 800 × 800 px</p>
        </div>
        <label class="btn btn-sm btn-outline-secondary foto-editor__elegir" [class.disabled]="ocupado()">
          {{ previa() ? 'Cambiar foto' : 'Seleccionar foto' }}
          <input type="file" accept="image/webp,image/jpeg,image/png,.webp,.jpg,.jpeg,.png"
            aria-label="Seleccionar imagen del producto" [disabled]="ocupado()" (change)="seleccionar($event)" />
        </label>
        @if (previa() || error()) { <button type="button" class="btn btn-sm btn-outline-secondary" [disabled]="ocupado()" (click)="quitar()">{{ previa() ? 'Quitar foto' : 'Continuar sin foto' }}</button> }
        @if (validando()) { <small role="status">Comprobando imagen…</small> }
        @if (error(); as mensaje) { <p class="foto-editor__error" role="alert">{{ mensaje }}</p> }
        @if (pendiente() && !error()) { <small>La foto se guarda junto con la receta. No puede pasar de 1600 × 1600 px.</small> }
      </div>
    } @else {
      <div class="foto-editor">
        <div class="foto-editor__previa"><app-foto-producto [src]="previa()" [nombre]="nombre()" /></div>
        <div class="foto-editor__contenido">
          <strong>Foto del producto <small>Opcional</small></strong>
          <p>WebP, JPG/JPEG o PNG · máximo 1 MB.<br>Recomendado: 800 × 800 px, cuadrada (1:1). Máximo: 1600 × 1600 px.</p>
          <div class="foto-editor__acciones">
            <label class="btn btn-sm btn-outline-secondary" [class.disabled]="ocupado()">
              {{ previa() ? 'Reemplazar foto' : 'Seleccionar foto' }}
              <input type="file" accept="image/webp,image/jpeg,image/png,.webp,.jpg,.jpeg,.png"
                aria-label="Seleccionar imagen del producto" [disabled]="ocupado()" (change)="seleccionar($event)" />
            </label>
            @if (previa() || error()) { <button type="button" class="btn btn-sm btn-outline-secondary" [disabled]="ocupado()" (click)="quitar()">{{ previa() ? 'Quitar foto' : 'Continuar sin foto' }}</button> }
            @if (independiente() && pendiente()) {
              <button type="button" class="btn btn-sm btn-primary" [disabled]="ocupado()" (click)="aplicar()">Guardar foto</button>
            }
          </div>
          @if (validando()) { <small role="status">Comprobando imagen…</small> }
          @if (error(); as mensaje) { <p class="foto-editor__error" role="alert">{{ mensaje }}</p> }
          @if (pendiente() && !error()) { <small>{{ independiente() ? 'Pulsa Guardar foto para aplicar este cambio.' : 'La foto se guardará al guardar el formulario.' }}</small> }
          @if (guardada()) { <small role="status">Foto actualizada.</small> }
        </div>
      </div>
    }
  `,
  styles: `
    .foto-editor { display:flex; gap:16px; padding:16px; border:1px solid #e2e8f0; background:#f8fafc; border-radius:12px; margin:12px 0; }
    .foto-editor__previa { width:104px; height:104px; border-radius:10px; flex-shrink:0; }
    .foto-editor__contenido { min-width:0; } strong { color:#334155; font-size:13px; } small { color:#64748b; font-size:11px; font-weight:400; }
    strong small { margin-left:6px; } p { color:#64748b; font-size:11px; margin:6px 0 10px; line-height:1.6; }
    .foto-editor__acciones { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:5px; }
    label { position:relative; overflow:hidden; } input { position:absolute; inset:0; opacity:0; width:100%; cursor:pointer; }
    p.foto-editor__error { color:#b91c1c; margin-bottom:0; }
    .foto-editor--tarjeta { flex-direction:column; justify-content:space-between; height:100%; margin:0; padding:16px; border-radius:12px; background:#f8fafc; font-family:'Segoe UI', system-ui, sans-serif; }
    .foto-editor__tope { display:flex; align-items:center; justify-content:space-between; gap:8px; }
    .foto-editor__tope strong { font-size:13px; font-weight:800; letter-spacing:-0.03em; text-transform:none; color:#334155; }
    .foto-editor__tope span { font-size:11px; font-weight:700; letter-spacing:0; color:#64748b; background:#e2e8f0; border-radius:999px; padding:2px 8px; }
    .foto-editor__fila { display:flex; align-items:center; gap:14px; margin:12px 0; }
    .foto-editor--tarjeta .foto-editor__previa { width:64px; height:64px; border-radius:12px; border:2px dashed #cbd5e1; background:#fff; }
    .foto-editor__fila p { margin:0; font-size:12px; font-weight:400; line-height:1.45; letter-spacing:0; color:#64748b; }
    .foto-editor--tarjeta .btn, .foto-editor--tarjeta small { font-family:inherit; letter-spacing:-0.01em; }
    .foto-editor__elegir { display:flex; align-items:center; justify-content:center; width:100%; }
    .foto-editor--tarjeta small, .foto-editor--tarjeta .foto-editor__error { margin-top:8px; }
    @media(max-width:560px) { .foto-editor { gap:12px; padding:12px; } .foto-editor__previa { width:72px; height:72px; } .foto-editor--tarjeta .foto-editor__previa { width:64px; height:64px; } }
  `,
})
export class EditorImagenProducto implements OnDestroy {
  private readonly api = inject(ImagenesProductoService);
  readonly imagen = input<string>();
  readonly nombre = input('producto');
  readonly productoId = input<number>();
  readonly independiente = input(false);
  readonly bloqueado = input(false);
  /** Tarjeta corta para el modal de receta. El resto de pantallas conserva la fila ancha. */
  readonly compacto = input(false);
  readonly cambioGuardado = output<void>();
  protected readonly error = signal('');
  readonly validando = signal(false);
  private readonly enviando = signal(false);
  protected readonly ocupado = computed(() => this.bloqueado() || this.enviando() || this.validando());
  private archivo: File | null = null;
  private revision = 0;
  private errorValidacion = false;
  private readonly borrada = signal(false);
  private readonly local = signal<string | undefined>(undefined);
  private readonly confirmada = signal<string | null | undefined>(undefined);
  protected readonly guardada = signal(false);
  protected readonly pendiente = computed(() => !!this.local() || this.borrada());
  protected readonly previa = computed(() => this.local() || (this.borrada() ? undefined : this.confirmada() === undefined ? this.imagen() : this.confirmada() ?? undefined));

  protected seleccionar(evento: Event): void {
    const input = evento.target as HTMLInputElement, archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;
    const revision = ++this.revision;
    this.validando.set(false);
    const error = validarArchivoImagen(archivo);
    this.errorValidacion = !!error;
    this.error.set(error ?? ''); this.guardada.set(false);
    if (error) return;
    this.validando.set(true);
    const url = URL.createObjectURL(archivo), foto = new Image();
    const terminar = () => { URL.revokeObjectURL(url); if (revision === this.revision) this.validando.set(false); };
    foto.onload = () => {
      if (revision !== this.revision) { terminar(); return; }
      if (foto.naturalWidth > 1600 || foto.naturalHeight > 1600) { this.errorValidacion = true; this.error.set('La resolución máxima es 1600 × 1600 px.'); }
      else {
        this.liberarPrevia(); this.archivo = archivo;
        this.local.set(URL.createObjectURL(archivo)); this.borrada.set(false);
      }
      terminar();
    };
    foto.onerror = () => { if (revision === this.revision) { this.errorValidacion = true; this.error.set('No se pudo leer la imagen. Selecciona un archivo válido.'); } terminar(); };
    foto.src = url;
  }
  protected quitar(): void {
    this.errorValidacion = false;
    this.revision++; this.validando.set(false); this.liberarPrevia(); this.archivo = null;
    this.borrada.set(!!(this.confirmada() === undefined ? this.imagen() : this.confirmada()));
    this.error.set(''); this.guardada.set(false);
  }
  guardar(id: number): Observable<void> {
    const error = this.comprobar();
    if (error) return throwError(() => new Error(error));
    if (!this.archivo && !this.borrada()) return of(undefined);
    const operacion = this.archivo ? this.api.guardar(id, this.archivo) : this.api.eliminar(id);
    return operacion.pipe(tap(url => {
      this.error.set('');
      this.confirmada.set(url ?? null); this.liberarPrevia(); this.archivo = null; this.borrada.set(false);
      this.guardada.set(true); this.cambioGuardado.emit();
    }), tap({ error: e => this.error.set(mensajeDeError(e, 'No se pudo guardar la foto. Puedes reintentar.')) }),
      map(() => undefined));
  }
  comprobar(): string | null {
    return this.validando() ? 'Espera a que termine la comprobación de la imagen.' : this.errorValidacion ? this.error() : null;
  }
  protected aplicar(): void {
    const id = this.productoId(); if (!id || this.ocupado()) return;
    this.enviando.set(true);
    this.guardar(id).subscribe({ next: () => this.enviando.set(false), error: () => this.enviando.set(false) });
  }
  private liberarPrevia(): void { const url = this.local(); if (url) URL.revokeObjectURL(url); this.local.set(undefined); }
  ngOnDestroy(): void { this.revision++; this.liberarPrevia(); }
}

