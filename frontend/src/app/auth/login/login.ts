import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { mensajeDeError } from '../../core/errores/api-error';
import { PasoMfa, Usuario } from '../auth.models';
import { AuthService } from '../auth.service';
import { rutaInicioDe } from '../paneles';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrls: ['./login-mfa.scss', './login.scss'],
})
export class Login {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly formulario = this.fb.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });

  readonly mostrarPassword = signal(false);
  readonly enviando = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);
  readonly pasoMfa = signal<PasoMfa | null>(null);
  readonly codigosRecuperacion = signal<string[]>([]);
  readonly usarRecuperacion = signal(false);
  readonly mostrarClaveManual = signal(false);
  readonly claveCopiada = signal(false);
  readonly tiempoRestante = signal('');
  readonly digitosOtp = signal<string[]>(['', '', '', '', '', '']);
  readonly segmentosRecuperacion = signal<string[]>(['', '', '', '']);
  readonly codigo = this.fb.control('', Validators.required);
  private usuarioVerificado: Usuario | null = null;
  private temporizador: ReturnType<typeof setInterval> | null = null;
  private avisoCopia: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    if (this.route.snapshot.queryParamMap.get('motivo') === 'expirada') {
      this.aviso.set('Tu sesión expiró o fue cerrada. Vuelve a iniciar sesión.');
    }
    this.destroyRef.onDestroy(() => this.detenerTemporizador());
  }

  campoInvalido(nombre: 'username' | 'password'): boolean {
    const control = this.formulario.controls[nombre];
    return control.invalid && (control.touched || control.dirty);
  }

  alternarPassword(): void {
    this.mostrarPassword.update((visible) => !visible);
  }

  usuarioIngresado(): string {
    return this.formulario.controls.username.value.trim();
  }

  ingresar(): void {
    if (this.enviando()) {
      return;
    }
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    const { username, password } = this.formulario.getRawValue();
    this.enviando.set(true);
    this.error.set(null);
    this.aviso.set(null);

    this.auth
      .login({ username: username.trim(), password })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (paso) => {
          this.formulario.controls.password.reset();
          this.abrirPasoMfa(paso);
          this.enviando.set(false);
        },
        error: (err: unknown) => {
          this.enviando.set(false);
          this.error.set(mensajeDeError(err, 'No se pudo iniciar sesión. Inténtalo nuevamente.'));
        },
      });
  }

  verificar(): void {
    const paso = this.pasoMfa();
    if (!paso || this.enviando()) return;
    if (!this.usarRecuperacion()) {
      const desdeDigitos = this.digitosOtp().join('');
      if (/^[0-9]{6}$/.test(desdeDigitos)) {
        this.codigo.setValue(desdeDigitos);
      }
    } else {
      const desdeSegmentos = this.segmentosRecuperacion().join('');
      if (/^[A-Z2-7]{16}$/i.test(desdeSegmentos)) {
        this.codigo.setValue(this.formatearRecuperacion(desdeSegmentos));
      }
    }
    const codigo = this.codigo.value.trim();
    if (!this.usarRecuperacion() && !/^[0-9]{6}$/.test(codigo)) {
      this.error.set('Escribe los 6 dígitos de tu autenticador.');
      return;
    }
    if (this.usarRecuperacion() && !/^[A-Z2-7 -]{16,24}$/i.test(codigo)) {
      this.error.set('Escribe un código de recuperación completo.');
      return;
    }
    this.enviando.set(true);
    this.error.set(null);
    this.auth
      .verificarMfa(paso.desafio, codigo, this.usarRecuperacion())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.limpiarCodigo();
          this.pasoMfa.set(null);
          this.detenerTemporizador();
          this.enviando.set(false);
          this.usuarioVerificado = respuesta.usuario;
          if (respuesta.codigosRecuperacion?.length) {
            this.codigosRecuperacion.set(respuesta.codigosRecuperacion);
          } else {
            this.entrar();
          }
        },
        error: (err) => {
          this.enviando.set(false);
          this.limpiarCodigo();
          this.error.set(mensajeDeError(err, 'No se pudo verificar el código.'));
        },
      });
  }

  volver(): void {
    if (this.enviando()) return;
    this.pasoMfa.set(null);
    this.limpiarCodigo();
    this.usarRecuperacion.set(false);
    this.mostrarClaveManual.set(false);
    this.claveCopiada.set(false);
    this.error.set(null);
    this.detenerTemporizador();
  }

  alternarRecuperacion(): void {
    this.usarRecuperacion.update((v) => !v);
    this.limpiarCodigo();
    this.error.set(null);
    if (this.usarRecuperacion()) {
      queueMicrotask(() => this.enfocarSegmento(0));
    }
  }

  alternarClaveManual(): void {
    this.mostrarClaveManual.update((v) => !v);
  }

  claveManualFormateada(clave: string | null | undefined): string {
    const limpia = (clave ?? '').replace(/\s+/g, '').toUpperCase();
    return limpia.replace(/(.{4})(?=.)/g, '$1 ');
  }

  async copiarClaveManual(): Promise<void> {
    const clave = this.pasoMfa()?.claveManual?.replace(/\s+/g, '') ?? '';
    if (!clave) return;
    try {
      await navigator.clipboard.writeText(clave);
      this.claveCopiada.set(true);
      if (this.avisoCopia) clearTimeout(this.avisoCopia);
      this.avisoCopia = setTimeout(() => this.claveCopiada.set(false), 2400);
    } catch {
      this.error.set('No se pudo copiar. Selecciona la clave y cópiala manualmente.');
    }
  }

  alEscribirDigito(indice: number, evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const valor = input.value.replace(/\D/g, '').slice(-1);
    input.value = valor;
    const digitos = [...this.digitosOtp()];
    digitos[indice] = valor;
    this.digitosOtp.set(digitos);
    this.sincronizarCodigoDesdeDigitos();
    if (valor && indice < 5) {
      this.enfocarDigito(indice + 1);
    }
  }

  alBorrarDigito(indice: number, evento: KeyboardEvent): void {
    if (evento.key !== 'Backspace') return;
    const digitos = [...this.digitosOtp()];
    if (digitos[indice]) {
      digitos[indice] = '';
      this.digitosOtp.set(digitos);
      this.sincronizarCodigoDesdeDigitos();
      return;
    }
    if (indice > 0) {
      digitos[indice - 1] = '';
      this.digitosOtp.set(digitos);
      this.sincronizarCodigoDesdeDigitos();
      this.enfocarDigito(indice - 1);
    }
  }

  alPegarCodigo(evento: ClipboardEvent): void {
    evento.preventDefault();
    const texto = evento.clipboardData?.getData('text') ?? '';
    const numeros = texto.replace(/\D/g, '').slice(0, 6).split('');
    const digitos = ['', '', '', '', '', ''];
    numeros.forEach((d, i) => {
      digitos[i] = d;
    });
    this.digitosOtp.set(digitos);
    this.sincronizarCodigoDesdeDigitos();
    this.enfocarDigito(Math.min(numeros.length, 5));
  }

  alEscribirSegmento(indice: number, evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const valor = input.value
      .toUpperCase()
      .replace(/[^A-Z2-7]/g, '')
      .slice(0, 4);
    input.value = valor;
    const segmentos = [...this.segmentosRecuperacion()];
    segmentos[indice] = valor;
    this.segmentosRecuperacion.set(segmentos);
    this.sincronizarCodigoDesdeSegmentos();
    if (valor.length === 4 && indice < 3) {
      this.enfocarSegmento(indice + 1);
    }
  }

  alBorrarSegmento(indice: number, evento: KeyboardEvent): void {
    if (evento.key !== 'Backspace') return;
    const input = evento.target as HTMLInputElement;
    if (input.value || indice === 0) return;
    this.enfocarSegmento(indice - 1);
  }

  alPegarRecuperacion(evento: ClipboardEvent): void {
    evento.preventDefault();
    this.aplicarRecuperacionPegada(evento.clipboardData?.getData('text') ?? '');
  }

  async pegarCodigoRecuperacion(): Promise<void> {
    try {
      const texto = await navigator.clipboard.readText();
      this.aplicarRecuperacionPegada(texto);
    } catch {
      this.error.set('No se pudo pegar. Escribe el código o pégalo en el primer bloque.');
    }
  }

  entrar(): void {
    if (!this.usuarioVerificado) return;
    this.codigosRecuperacion.set([]);
    void this.router.navigateByUrl(this.destinoTrasLogin(this.usuarioVerificado));
  }

  descargarCodigos(): void {
    const texto =
      'La Ramadita · códigos de recuperación 2FA\nCada código funciona una sola vez. Guárdalos en un lugar seguro.\n\n' +
      this.codigosRecuperacion().join('\n');
    const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = 'la-ramadita-recuperacion-2fa.txt';
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  /**
   * Vuelve a la ruta interna que pidió el usuario antes de ser enviado al login;
   * si no hay ninguna, va al panel de su rol. Si la ruta pedida pertenece a
   * otro panel, el guard de rol lo redirigirá a su propio panel.
   */
  private destinoTrasLogin(usuario: Usuario): string {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    const esInterna = !!returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('/login');
    return esInterna ? returnUrl : rutaInicioDe(usuario);
  }

  private abrirPasoMfa(paso: PasoMfa): void {
    this.pasoMfa.set(paso);
    this.limpiarCodigo();
    this.usarRecuperacion.set(false);
    this.mostrarClaveManual.set(false);
    this.claveCopiada.set(false);
    this.error.set(null);
    this.iniciarTemporizador(paso.expiraEn);
  }

  private sincronizarCodigoDesdeDigitos(): void {
    this.codigo.setValue(this.digitosOtp().join(''));
  }

  private sincronizarCodigoDesdeSegmentos(): void {
    const limpio = this.segmentosRecuperacion().join('');
    this.codigo.setValue(limpio.length === 16 ? this.formatearRecuperacion(limpio) : limpio);
  }

  private formatearRecuperacion(codigo: string): string {
    const limpio = codigo.replace(/[^A-Z2-7]/gi, '').toUpperCase().slice(0, 16);
    return [limpio.slice(0, 4), limpio.slice(4, 8), limpio.slice(8, 12), limpio.slice(12, 16)]
      .filter(Boolean)
      .join('-');
  }

  private aplicarRecuperacionPegada(texto: string): void {
    const limpio = texto.toUpperCase().replace(/[^A-Z2-7]/g, '').slice(0, 16);
    const segmentos = [
      limpio.slice(0, 4),
      limpio.slice(4, 8),
      limpio.slice(8, 12),
      limpio.slice(12, 16),
    ];
    this.segmentosRecuperacion.set(segmentos);
    this.sincronizarCodigoDesdeSegmentos();
    this.enfocarSegmento(Math.min(Math.floor(Math.max(limpio.length - 1, 0) / 4), 3));
  }

  private limpiarCodigo(): void {
    this.codigo.reset();
    this.digitosOtp.set(['', '', '', '', '', '']);
    this.segmentosRecuperacion.set(['', '', '', '']);
  }

  private enfocarDigito(indice: number): void {
    queueMicrotask(() => {
      const nodo = document.getElementById(`otp-${indice}`) as HTMLInputElement | null;
      nodo?.focus();
      nodo?.select();
    });
  }

  private enfocarSegmento(indice: number): void {
    queueMicrotask(() => {
      const nodo = document.getElementById(`rec-${indice}`) as HTMLInputElement | null;
      nodo?.focus();
      nodo?.select();
    });
  }

  private iniciarTemporizador(expiraEn: string): void {
    this.detenerTemporizador();
    const actualizar = () => {
      const restoMs = new Date(expiraEn).getTime() - Date.now();
      if (Number.isNaN(restoMs) || restoMs <= 0) {
        this.tiempoRestante.set('00:00');
        this.detenerTemporizador();
        return;
      }
      const total = Math.floor(restoMs / 1000);
      const mins = Math.floor(total / 60)
        .toString()
        .padStart(2, '0');
      const secs = (total % 60).toString().padStart(2, '0');
      this.tiempoRestante.set(`${mins}:${secs}`);
    };
    actualizar();
    this.temporizador = setInterval(actualizar, 1000);
  }

  private detenerTemporizador(): void {
    if (this.temporizador) {
      clearInterval(this.temporizador);
      this.temporizador = null;
    }
    if (this.avisoCopia) {
      clearTimeout(this.avisoCopia);
      this.avisoCopia = null;
    }
  }
}
