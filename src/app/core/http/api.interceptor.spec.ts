import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { authGuard } from '../auth/auth.guard';
import { SessionService } from '../auth/session.service';
import { API_BASE_URL } from '../config/api-base-url';
import { apiInterceptor } from './api.interceptor';

const BASE = 'https://api.test';

describe('core auth', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE },
      ],
    });
  });

  it('adds the bearer token only to API requests', () => {
    TestBed.inject(SessionService).start({ accessToken: 'abc', refreshToken: 'r' });
    const http = TestBed.inject(HttpClient);
    const ctrl = TestBed.inject(HttpTestingController);

    http.get(`${BASE}/x`).subscribe();
    http.get('https://other.test/y').subscribe();

    expect(ctrl.expectOne(`${BASE}/x`).request.headers.get('Authorization')).toBe('Bearer abc');
    expect(ctrl.expectOne('https://other.test/y').request.headers.has('Authorization')).toBe(false);
  });

  it('clears the session on 401', () => {
    const sessions = TestBed.inject(SessionService);
    sessions.start({ accessToken: 'abc', refreshToken: 'r' });
    TestBed.inject(HttpClient)
      .get(`${BASE}/x`)
      .subscribe({ error: () => undefined });

    TestBed.inject(HttpTestingController)
      .expectOne(`${BASE}/x`)
      .flush('', { status: 401, statusText: 'Unauthorized' });

    expect(sessions.isAuthenticated()).toBe(false);
  });

  it('redirects unauthenticated users to /login', () => {
    const result = TestBed.runInInjectionContext(() => authGuard({} as never, [] as never));
    expect(result).toEqual(TestBed.inject(Router).createUrlTree(['/login']));
  });
});
