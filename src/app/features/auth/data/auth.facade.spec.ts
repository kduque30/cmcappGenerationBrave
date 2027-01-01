import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SessionService } from '@core/auth/session.service';
import { API_BASE_URL } from '@core/config/api-base-url';
import { apiInterceptor } from '@core/http/api.interceptor';
import { AuthFacade } from './auth.facade';

describe('AuthFacade', () => {
  const base = 'https://api.test/functions/v1';
  const credentials = { email: 'user@example.test', password: 'synthetic' };
  let facade: AuthFacade;
  let sessions: SessionService;
  let http: HttpTestingController;

  beforeEach(() => {
    jest.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: base },
      ],
    });
    facade = TestBed.inject(AuthFacade);
    sessions = TestBed.inject(SessionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    sessions.clear();
    http.verify();
    jest.useRealTimers();
  });

  it('maps the confirmed login response to the in-memory session', () => {
    const next = jest.fn();
    facade.login(credentials).subscribe(next);
    const request = http.expectOne(`${base}/login`);
    expect(request.request.body).toEqual(credentials);
    expect(facade.isAuthenticated()).toBe(false);
    const response = {
      access_token: 'synthetic-access',
      refresh_token: 'synthetic-refresh',
      token_type: 'bearer',
      expires_in: 3,
    };
    request.flush(response);
    expect(next).toHaveBeenCalledWith(response);
    expect(facade.session()).toEqual({
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      expiresIn: 3,
    });
    jest.advanceTimersByTime(3000);
    expect(facade.isAuthenticated()).toBe(false);
  });

  it('rejects an incomplete login response without creating a session', () => {
    const next = jest.fn();
    const error = jest.fn();
    facade.login(credentials).subscribe({ next, error });
    http.expectOne(`${base}/login`).flush({ expires_in: 60 });
    expect(next).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalled();
    expect(facade.session()).toBeNull();
  });

  it.each([0, -1])('rejects expires_in %s without starting a session', (expires_in) => {
    const next = jest.fn();
    const error = jest.fn();
    const start = jest.spyOn(sessions, 'start');
    facade.login(credentials).subscribe({ next, error });
    http.expectOne(`${base}/login`).flush({
      access_token: 'synthetic-access',
      refresh_token: 'synthetic-refresh',
      token_type: 'bearer',
      expires_in,
    });
    expect(next).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(new Error('Respuesta de inicio de sesión inválida'));
    expect(start).not.toHaveBeenCalled();
    expect(facade.session()).toBeNull();
    expect(facade.isAuthenticated()).toBe(false);
  });

  it('propagates login errors without creating a session', () => {
    const next = jest.fn();
    const error = jest.fn();
    facade.login(credentials).subscribe({ next, error });
    http.expectOne(`${base}/login`).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(next).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 401 }));
    expect(facade.session()).toBeNull();
  });

  it.each([200, 500])('sends an authenticated logout and clears state on HTTP %s', (status) => {
    sessions.start({ accessToken: 'synthetic-access', refreshToken: 'synthetic', expiresIn: 60 });
    const next = jest.fn();
    const error = jest.fn();
    facade.logout().subscribe({ next, error });
    const request = http.expectOne(`${base}/logout`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer synthetic-access');
    expect(request.request.body).toBeNull();
    expect(facade.isAuthenticated()).toBe(true);
    if (status === 200) {
      request.flush({ message: 'Sesión cerrada' });
      expect(next).toHaveBeenCalledWith({ message: 'Sesión cerrada' });
      expect(error).not.toHaveBeenCalled();
    } else {
      request.flush({}, { status, statusText: 'Server Error' });
      expect(next).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledWith(expect.objectContaining({ status }));
    }
    expect(facade.session()).toBeNull();
    expect(facade.isAuthenticated()).toBe(false);
  });

  it.each([200, 401, 500])('keeps a newer login after a pending logout returns HTTP %s', (status) => {
    sessions.start({ accessToken: 'old-access', refreshToken: 'old-refresh', expiresIn: 60 });
    const next = jest.fn();
    const error = jest.fn();
    facade.logout().subscribe({ next, error });
    const logout = http.expectOne(`${base}/logout`);
    expect(logout.request.headers.get('Authorization')).toBe('Bearer old-access');

    facade.login(credentials).subscribe();
    http.expectOne(`${base}/login`).flush({
      access_token: 'new-access',
      refresh_token: 'new-refresh',
      token_type: 'bearer',
      expires_in: 60,
    });

    if (status === 200) {
      logout.flush({ message: 'Sesión cerrada' });
      expect(next).toHaveBeenCalledWith({ message: 'Sesión cerrada' });
    } else {
      logout.flush({}, { status, statusText: status === 401 ? 'Unauthorized' : 'Server Error' });
      expect(error).toHaveBeenCalledWith(expect.objectContaining({ status }));
    }

    expect(facade.session()?.accessToken).toBe('new-access');
    expect(facade.isAuthenticated()).toBe(true);
  });
});
