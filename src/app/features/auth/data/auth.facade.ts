import { Injectable, inject } from '@angular/core';
import { Observable, defer, finalize, tap } from 'rxjs';
import { SessionService } from '@core/auth/session.service';
import { AuthApiService } from '@core/http/auth-api.service';
import { LoginRequest, LoginResponse, LogoutResponse } from '@shared/models/auth';

@Injectable({ providedIn: 'root' })
export class AuthFacade {
  private readonly api = inject(AuthApiService);
  private readonly sessions = inject(SessionService);

  readonly session = this.sessions.session;
  readonly isAuthenticated = this.sessions.isAuthenticated;

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.api.login(request).pipe(
      tap((response) => {
        if (
          !response ||
          typeof response.access_token !== 'string' ||
          !response.access_token ||
          typeof response.refresh_token !== 'string' ||
          !response.refresh_token ||
          typeof response.token_type !== 'string' ||
          !Number.isSafeInteger(response.expires_in) ||
          response.expires_in <= 0
        ) {
          throw new Error('Respuesta de inicio de sesión inválida');
        }
        this.sessions.start({
          accessToken: response.access_token,
          refreshToken: response.refresh_token,
          expiresIn: response.expires_in,
        });
      }),
    );
  }

  logout(): Observable<LogoutResponse> {
    return defer(() => {
      const session = this.sessions.getValidSession();
      return this.api.logout().pipe(
        finalize(() => {
          if (this.sessions.session() === session) {
            this.sessions.clear();
          }
        }),
      );
    });
  }
}
