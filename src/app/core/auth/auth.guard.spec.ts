import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { API_BASE_URL } from '../config/api-base-url';
import { apiInterceptor } from '../http/api.interceptor';
import { authGuard } from './auth.guard';
import { SessionService } from './session.service';

describe('authGuard', () => {
  const apiBase = 'https://api.test/functions/v1';
  let router: Router;
  let sessions: SessionService;

  const runGuard = () =>
    TestBed.runInInjectionContext(() =>
      authGuard(router.routerState.snapshot.root, router.routerState.snapshot),
    );

  const expectLoginTree = (result: ReturnType<typeof authGuard>) => {
    expect(result).toBeInstanceOf(UrlTree);
    if (!(result instanceof UrlTree)) {
      throw new Error('Expected a login UrlTree');
    }
    expect(router.serializeUrl(result)).toBe('/login');
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: apiBase },
      ],
    });
    router = TestBed.inject(Router);
    sessions = TestBed.inject(SessionService);
    jest.spyOn(router, 'navigate');
    jest.spyOn(router, 'navigateByUrl');
  });

  afterEach(() => {
    expect(router.navigate).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    TestBed.inject(HttpTestingController).verify();
    jest.restoreAllMocks();
  });

  it('allows activation when a session is present', () => {
    sessions.start({ accessToken: 'synthetic', refreshToken: 'synthetic', expiresIn: 3600 });

    expect(runGuard()).toBe(true);
  });

  it('returns a login UrlTree when there is no session', () => {
    expectLoginTree(runGuard());
  });

  it('rejects an expired session before the timer fires or any API request is sent', () => {
    const now = Date.now();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(now);
    sessions.start({ accessToken: 'synthetic', refreshToken: 'synthetic', expiresIn: 3600 });
    expect(runGuard()).toBe(true);

    clock.mockReturnValue(now + 3_600_001);
    expect(sessions.session()).not.toBeNull();
    expectLoginTree(runGuard());
    expect(sessions.session()).toBeNull();
  });

  it('returns a login UrlTree after an API 401 clears the session', () => {
    sessions.start({ accessToken: 'synthetic', refreshToken: 'synthetic', expiresIn: 3600 });
    expect(runGuard()).toBe(true);

    const errorHandler = jest.fn();
    TestBed.inject(HttpClient).post(`${apiBase}/logout`, null).subscribe({ error: errorHandler });
    TestBed.inject(HttpTestingController)
      .expectOne(`${apiBase}/logout`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(errorHandler).toHaveBeenCalledWith(expect.objectContaining({ status: 401 }));
    expect(sessions.isAuthenticated()).toBe(false);
    expectLoginTree(runGuard());
  });
});
