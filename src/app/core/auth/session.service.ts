import { Injectable, computed, signal } from '@angular/core';

export interface Session {
  accessToken: string;
  refreshToken: string;
}

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly _session = signal<Session | null>(null);

  readonly session = this._session.asReadonly();
  readonly isAuthenticated = computed(() => this._session() !== null);

  start(session: Session): void {
    this._session.set(session);
  }

  clear(): void {
    this._session.set(null);
  }
}
