import { Injectable, computed, signal } from '@angular/core';

export interface Session {
  accessToken: string;
  refreshToken: string;
  /** Duración de la sesión en segundos. */
  expiresIn: number;
}

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly _session = signal<Session | null>(null);
  private expiresAt = 0;
  private expirationTimer: ReturnType<typeof setTimeout> | undefined;

  readonly session = this._session.asReadonly();
  readonly isAuthenticated = computed(() => this._session() !== null);

  start(session: Session): void {
    this.clear();
    if (!Number.isFinite(session.expiresIn) || session.expiresIn <= 0) {
      return;
    }
    this.expiresAt = Date.now() + session.expiresIn * 1000;
    this._session.set(session);
    this.scheduleExpiration();
  }

  getValidSession(): Session | null {
    if (this._session() !== null && Date.now() >= this.expiresAt) {
      this.clear();
    }
    return this._session();
  }

  clear(): void {
    if (this.expirationTimer !== undefined) {
      clearTimeout(this.expirationTimer);
      this.expirationTimer = undefined;
    }
    this.expiresAt = 0;
    this._session.set(null);
  }

  private scheduleExpiration(): void {
    const remaining = this.expiresAt - Date.now();
    if (remaining <= 0) {
      this.clear();
      return;
    }
    this.expirationTimer = setTimeout(() => this.scheduleExpiration(), Math.min(remaining, 2147483647));
  }
}
