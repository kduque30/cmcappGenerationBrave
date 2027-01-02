import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonCard } from '@ionic/angular/ion-card';
import { IonCardContent } from '@ionic/angular/ion-card-content';
import { IonCardHeader } from '@ionic/angular/ion-card-header';
import { IonCardSubtitle } from '@ionic/angular/ion-card-subtitle';
import { IonCardTitle } from '@ionic/angular/ion-card-title';
import { IonContent } from '@ionic/angular/ion-content';
import { IonInput } from '@ionic/angular/ion-input';
import { IonInputPasswordToggle } from '@ionic/angular/ion-input-password-toggle';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import { finalize } from 'rxjs';
import { AuthFacade } from '../../data/auth.facade';

export type LoginStatus = 'idle' | 'submitting' | 'error' | 'offline';

const LOGIN_ERROR_MESSAGES = {
  offline: 'Sin conexión a internet. Verifica tu conexión e intenta nuevamente.',
  invalidCredentials: 'Correo o contraseña incorrectos, o tu cuenta no está habilitada.',
  rateLimit: 'Demasiados intentos de inicio de sesión. Espera unos minutos e intenta nuevamente.',
  generic: 'No se pudo iniciar sesión en este momento. Intenta nuevamente.',
} as const;

function resolveLoginError(error: unknown): { status: 'error' | 'offline'; message: string } {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return { status: 'offline', message: LOGIN_ERROR_MESSAGES.offline };
    }
    if (error.status === 400 || error.status === 401) {
      return { status: 'error', message: LOGIN_ERROR_MESSAGES.invalidCredentials };
    }
    if (error.status === 429) {
      return { status: 'error', message: LOGIN_ERROR_MESSAGES.rateLimit };
    }
  }
  return { status: 'error', message: LOGIN_ERROR_MESSAGES.generic };
}

function trimmedRequiredValidator(control: AbstractControl<string>): ValidationErrors | null {
  return typeof control.value === 'string' && control.value.trim().length > 0
    ? null
    : { required: true };
}

function trimmedEmailValidator(control: AbstractControl<string>): ValidationErrors | null {
  if (typeof control.value !== 'string') {
    return null;
  }
  const trimmed = control.value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  return Validators.email(new FormControl(trimmed));
}

@Component({
  selector: 'app-login-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.html',
  styleUrl: './login.css',
  imports: [
    ReactiveFormsModule,
    IonButton,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardSubtitle,
    IonCardTitle,
    IonContent,
    IonInput,
    IonInputPasswordToggle,
    IonSpinner,
  ],
})
export class LoginPage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authFacade = inject(AuthFacade);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly status = signal<LoginStatus>('idle');
  readonly errorMessage = signal<string | null>(null);
  readonly isSubmitting = computed(() => this.status() === 'submitting');

  readonly form = this.fb.group({
    email: ['', [trimmedRequiredValidator, trimmedEmailValidator]],
    password: ['', [trimmedRequiredValidator]],
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.clearError();
    });
  }

  onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.clearError();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const email = raw.email.trim();
    const password = raw.password;

    this.status.set('submitting');

    this.authFacade
      .login({ email, password })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (this.status() === 'submitting') {
            this.status.set('idle');
          }
        }),
      )
      .subscribe({
        next: () => {
          this.errorMessage.set(null);
          this.status.set('idle');
          void this.router.navigateByUrl('/attendance');
        },
        error: (error: unknown) => {
          const resolved = resolveLoginError(error);
          this.errorMessage.set(resolved.message);
          this.status.set(resolved.status);
        },
      });
  }

  private clearError(): void {
    if (this.errorMessage() !== null) {
      this.errorMessage.set(null);
    }
    if (this.status() === 'error' || this.status() === 'offline') {
      this.status.set('idle');
    }
  }
}
