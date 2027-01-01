import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LoginRequest, LoginResponse, LogoutResponse } from '@shared/models/auth';
import { SessionService } from '../auth/session.service';
import { API_BASE_URL } from '../config/api-base-url';
import { apiInterceptor } from './api.interceptor';
import { AuthApiService } from './auth-api.service';

describe('AuthApiService', () => {
  const base = 'https://api.test/functions/v1';
  let api: AuthApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: `${base}/` },
      ],
    });
    api = TestBed.inject(AuthApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('posts login credentials and emits only the returned session DTO', () => {
    const body: LoginRequest = { email: 'user@example.test', password: 'synthetic' };
    const response: LoginResponse = {
      access_token: 'synthetic-access',
      refresh_token: 'synthetic-refresh',
      token_type: 'bearer',
      expires_in: 3600,
    };
    const next = jest.fn();
    api.login(body).subscribe(next);
    const req = http.expectOne(`${base}/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    expect(next).not.toHaveBeenCalled();
    req.flush(response);
    expect(next).toHaveBeenCalledWith(response);
    expect(TestBed.inject(SessionService).isAuthenticated()).toBe(false);
  });

  it('posts logout without a body and delegates bearer authentication to the interceptor', () => {
    TestBed.inject(SessionService).start({
      accessToken: 'synthetic-access',
      refreshToken: 'synthetic-refresh',
      expiresIn: 3600,
    });
    const response: LogoutResponse = { message: 'Sesión cerrada' };
    const next = jest.fn();
    api.logout().subscribe(next);
    const req = http.expectOne(`${base}/logout`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    expect(req.request.headers.get('Authorization')).toBe('Bearer synthetic-access');
    expect(next).not.toHaveBeenCalled();
    req.flush(response);
    expect(next).toHaveBeenCalledWith(response);
  });

  it('propagates login failure without emitting success', () => {
    const next = jest.fn();
    const error = jest.fn();
    api.login({ email: 'user@example.test', password: 'synthetic' }).subscribe({ next, error });
    http.expectOne(`${base}/login`).flush({ error: 'invalid' }, { status: 401, statusText: 'Unauthorized' });
    expect(next).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 401 }));
  });
});
