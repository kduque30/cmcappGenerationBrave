import { DOCUMENT } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SessionService } from '@core/auth/session.service';
import { API_BASE_URL } from '@core/config/api-base-url';
import { apiInterceptor } from '@core/http/api.interceptor';
import { AuthApiService } from '@core/http/auth-api.service';
import { LoginRequest, LoginResponse, LogoutResponse } from '@shared/models/auth';

describe('Contrato HTTP de auth', () => {
  let base: string;
  let api: AuthApiService;
  let http: HttpTestingController;
  let session: SessionService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useFactory: (document: Document) => document.baseURI, deps: [DOCUMENT] },
      ],
    });
    base = TestBed.inject(API_BASE_URL).replace(/\/+$/, '');
    api = TestBed.inject(AuthApiService);
    http = TestBed.inject(HttpTestingController);
    session = TestBed.inject(SessionService);
  });

  afterEach(() => http.verify());

  it('envía email y password a login y entrega la respuesta canónica', () => {
    const body: LoginRequest = { email: 'person@example.test', password: 'synthetic-password' };
    const response: LoginResponse = {
      access_token: 'synthetic-access',
      refresh_token: 'synthetic-refresh',
      token_type: 'bearer',
      expires_in: 3600,
    };
    const next = jest.fn();
    const error = jest.fn();
    api.login(body).subscribe({ next, error });

    const request = http.expectOne(`${base}/login`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    expect(request.request.headers.has('Authorization')).toBe(false);
    expect(next).not.toHaveBeenCalled();
    request.flush(response);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(response);
    expect(error).not.toHaveBeenCalled();
  });

  it('envía logout sin body con bearer del interceptor y entrega message', () => {
    session.start({
      accessToken: 'synthetic-access',
      refreshToken: 'synthetic-refresh',
      expiresIn: 3600,
    });
    const response: LogoutResponse = { message: 'Sesión cerrada' };
    const next = jest.fn();
    const error = jest.fn();
    api.logout().subscribe({ next, error });

    const request = http.expectOne(`${base}/logout`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBeNull();
    expect(request.request.headers.get('Authorization')).toBe('Bearer synthetic-access');
    expect(next).not.toHaveBeenCalled();
    request.flush(response);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(response);
    expect(error).not.toHaveBeenCalled();
  });

  it('propaga el error de login sin emitir éxito', () => {
    const next = jest.fn();
    const error = jest.fn();
    const complete = jest.fn();
    api.login({ email: 'person@example.test', password: 'synthetic-password' }).subscribe({
      next, error, complete,
    });
    const response = { error: 'Credenciales inválidas' };
    http.expectOne(`${base}/login`).flush(response, { status: 401, statusText: 'Unauthorized' });

    expect(next).not.toHaveBeenCalled();
    expect(complete).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 401, error: response }));
  });

  it('propaga el error de logout sin emitir éxito', () => {
    session.start({
      accessToken: 'synthetic-access',
      refreshToken: 'synthetic-refresh',
      expiresIn: 3600,
    });
    const next = jest.fn();
    const error = jest.fn();
    const complete = jest.fn();
    api.logout().subscribe({ next, error, complete });
    const request = http.expectOne(`${base}/logout`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer synthetic-access');
    const response = { error: 'Token inválido' };
    request.flush(response, { status: 401, statusText: 'Unauthorized' });

    expect(next).not.toHaveBeenCalled();
    expect(complete).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 401, error: response }));
  });
});
