import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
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
    TestBed.inject(SessionService).start({ accessToken: 'abc', refreshToken: 'r', expiresIn: 3600 });
    const http = TestBed.inject(HttpClient);
    const ctrl = TestBed.inject(HttpTestingController);

    http.get(`${BASE}/x`).subscribe();
    http.get('https://other.test/y').subscribe();

    expect(ctrl.expectOne(`${BASE}/x`).request.headers.get('Authorization')).toBe('Bearer abc');
    expect(ctrl.expectOne('https://other.test/y').request.headers.has('Authorization')).toBe(false);
  });

  it('clears the session on 401', () => {
    const sessions = TestBed.inject(SessionService);
    sessions.start({ accessToken: 'abc', refreshToken: 'r', expiresIn: 3600 });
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

describe('apiInterceptor URL boundaries', () => {
  const apiBase = 'https://api.test/functions/v1/';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: apiBase },
        { provide: DOCUMENT, useValue: { baseURI: 'https://frontend.test/app/' } },
      ],
    });

  });

  it.each([
    ['https://api.test/functions/v1', true],
    ['https://api.test/functions/v1/', true],
    ['https://api.test/functions/v1/login?next=/other', true],
    ['https://API.TEST:443/functions/v1/child', true],
    ['https://api.test/functions/v10/child', false],
    ['https://api.test/functions/v1evil', false],
    ['https://api.test/functions/v1/../other', false],
    ['https://api.test.evil.test/functions/v1/child', false],
    ['https://api.test@evil.test/functions/v1/child', false],
    ['http://api.test/functions/v1/child', false],
    ['https://api.test:444/functions/v1/child', false],
    ['/functions/v1/child', false],
    ['//evil.test/functions/v1/child', false],
    ['http://[invalid', false],
  ])('classifies %s as API: %s', (url, expected) => {
    TestBed.inject(SessionService).start({
      accessToken: 'synthetic',
      refreshToken: 'synthetic-refresh',
      expiresIn: 3600,
    });
    TestBed.inject(HttpClient).get(url).subscribe();
    const request = TestBed.inject(HttpTestingController).expectOne(url);
    expect(request.request.headers.get('Authorization')).toBe(expected ? 'Bearer synthetic' : null);
    request.flush({});
    TestBed.inject(HttpTestingController).verify();
  });

  it('never sends an expired bearer even when the timer was delayed', () => {
    jest.useFakeTimers();
    try {
      jest.setSystemTime(0);
      const sessions = TestBed.inject(SessionService);
      sessions.start({ accessToken: 'synthetic', refreshToken: 'synthetic', expiresIn: 1 });
      jest.setSystemTime(1000);
      const url = `${apiBase}child`;
      TestBed.inject(HttpClient).get(url).subscribe();
      const request = TestBed.inject(HttpTestingController).expectOne(url);
      expect(request.request.headers.has('Authorization')).toBe(false);
      expect(sessions.isAuthenticated()).toBe(false);
      request.flush({});
    } finally {
      jest.useRealTimers();
    }
  });

  it('does not add authorization without a session', () => {
    const url = `${apiBase}login`;
    TestBed.inject(HttpClient).get(url).subscribe();
    const request = TestBed.inject(HttpTestingController).expectOne(url);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
  });

  it.each([
    'https://api.test/functions/v10/child',
    'https://api.test.evil.test/functions/v1/child',
    '/functions/v1/child',
  ])('preserves the session and propagates an external 401 from %s', (url) => {
    const sessions = TestBed.inject(SessionService);
    sessions.start({ accessToken: 'synthetic', refreshToken: 'synthetic-refresh', expiresIn: 3600 });
    const errorHandler = jest.fn();
    TestBed.inject(HttpClient).get(url).subscribe({ error: errorHandler });
    TestBed.inject(HttpTestingController)
      .expectOne(url)
      .flush('', { status: 401, statusText: 'Unauthorized' });
    expect(sessions.isAuthenticated()).toBe(true);
    expect(errorHandler).toHaveBeenCalledWith(expect.objectContaining({ status: 401 }));
  });

  it('clears the session and propagates an API 401', () => {
    const sessions = TestBed.inject(SessionService);
    sessions.start({ accessToken: 'synthetic', refreshToken: 'synthetic-refresh', expiresIn: 3600 });
    const errorHandler = jest.fn();
    const url = `${apiBase}child`;
    TestBed.inject(HttpClient).get(url).subscribe({ error: errorHandler });
    TestBed.inject(HttpTestingController)
      .expectOne(url)
      .flush('', { status: 401, statusText: 'Unauthorized' });
    expect(sessions.isAuthenticated()).toBe(false);
    expect(errorHandler).toHaveBeenCalledWith(expect.objectContaining({ status: 401 }));
  });

  it('does not clear the session for an API error other than 401', () => {
    const sessions = TestBed.inject(SessionService);
    sessions.start({ accessToken: 'synthetic', refreshToken: 'synthetic-refresh', expiresIn: 3600 });
    const url = `${apiBase}child`;
    TestBed.inject(HttpClient).get(url).subscribe({ error: () => undefined });
    TestBed.inject(HttpTestingController)
      .expectOne(url)
      .flush('', { status: 500, statusText: 'Server Error' });
    expect(sessions.isAuthenticated()).toBe(true);
  });
});

describe('apiInterceptor relative request resolution', () => {
  it('uses the document base when it matches the API origin and path', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://api.test/functions/v1' },
        { provide: DOCUMENT, useValue: { baseURI: 'https://api.test/functions/v1/' } },
      ],
    });
    TestBed.inject(SessionService).start({
      accessToken: 'synthetic',
      refreshToken: 'synthetic-refresh',
      expiresIn: 3600,
    });
    TestBed.inject(HttpClient).get('child').subscribe();
    const request = TestBed.inject(HttpTestingController).expectOne('child');
    expect(request.request.headers.get('Authorization')).toBe('Bearer synthetic');
    request.flush({});
  });
});

describe('apiInterceptor invalid base URL', () => {
  it.each(['not a URL', 'file:///functions/v1'])('fails closed for %s', (base) => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: base },
      ],
    });

    const sessions = TestBed.inject(SessionService);
    sessions.start({ accessToken: 'synthetic', refreshToken: 'synthetic-refresh', expiresIn: 3600 });
    const url = 'https://api.test/functions/v1/child';
    TestBed.inject(HttpClient).get(url).subscribe({ error: () => undefined });
    const request = TestBed.inject(HttpTestingController).expectOne(url);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush('', { status: 401, statusText: 'Unauthorized' });
    expect(sessions.isAuthenticated()).toBe(true);
  });
});
