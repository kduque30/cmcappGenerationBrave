import { DOCUMENT } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { SessionService } from '@core/auth/session.service';
import { API_BASE_URL } from '@core/config/api-base-url';
import { apiInterceptor } from '@core/http/api.interceptor';
import { AuthApiService } from '@core/http/auth-api.service';
import { provideIonicAngular } from '@ionic/angular/provide';
import { LoginRequest, LoginResponse, LogoutResponse } from '@shared/models/auth';
import { LoginPage } from './login';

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

describe('LoginPage', () => {
  let base: string;
  let http: HttpTestingController;
  let router: Router;
  let session: SessionService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        {
          provide: API_BASE_URL,
          useFactory: (document: Document) => document.baseURI,
          deps: [DOCUMENT],
        },
      ],
    }).compileComponents();

    base = TestBed.inject(API_BASE_URL).replace(/\/+$/, '');
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    session = TestBed.inject(SessionService);
  });

  afterEach(() => {
    session.clear();
    http.verify();
  });

  function createFixture() {
    const fixture = TestBed.createComponent(LoginPage);
    fixture.detectChanges();
    return fixture;
  }

  it('renderiza correo, contraseña, toggle de visibilidad, botón de envío y no ofrece recuperación de contraseña', () => {
    const fixture = createFixture();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Generación de Valientes');
    expect(element.textContent).toContain('Iniciar sesión');
    expect(element.textContent).toContain('Ingresa para gestionar puerta, retiros y lista diaria');
    expect(element.textContent).toContain('¿Necesitas acceso? Solicítalo a la administración');

    const emailInput = element.querySelector('ion-input[formcontrolname="email"], ion-input[type="email"]');
    const passwordInput = element.querySelector(
      'ion-input[formcontrolname="password"], ion-input[type="password"]',
    );
    const passwordToggle = element.querySelector('ion-input-password-toggle');
    const submitButton = element.querySelector('ion-button[type="submit"]');

    expect(emailInput).not.toBeNull();
    expect(emailInput?.getAttribute('autocomplete')).toBe('email');
    expect(emailInput?.getAttribute('placeholder')).toBe('educadora@centromisionerocristiano.com');

    expect(passwordInput).not.toBeNull();
    expect(passwordInput?.getAttribute('autocomplete')).toBe('current-password');
    expect(passwordToggle).not.toBeNull();

    expect(submitButton).not.toBeNull();
    expect(submitButton?.textContent?.trim()).toBe('Ingresar al panel');

    expect(element.querySelector('a')).toBeNull();
    expect(element.textContent?.toLowerCase()).not.toContain('olvidaste');
    expect(element.textContent?.toLowerCase()).not.toContain('recuperar');
  });

  it('rechaza el envío cuando el formulario está vacío o contiene solo espacios sin llamar a la API', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const navigateSpy = jest.spyOn(router, 'navigateByUrl');

    component.onSubmit();
    fixture.detectChanges();

    expect(component.form.controls.email.touched).toBe(true);
    expect(component.form.controls.password.touched).toBe(true);
    expect(component.status()).toBe('idle');
    expect(navigateSpy).not.toHaveBeenCalled();
    http.expectNone(`${base}/login`);

    component.form.setValue({
      email: '   ',
      password: '   ',
    });
    component.onSubmit();
    fixture.detectChanges();

    expect(component.form.invalid).toBe(true);
    expect(component.form.controls.email.hasError('required')).toBe(true);
    expect(component.form.controls.password.hasError('required')).toBe(true);
    expect(navigateSpy).not.toHaveBeenCalled();
    http.expectNone(`${base}/login`);

    component.form.setValue({
      email: 'correo-invalido',
      password: 'synthetic-password',
    });
    component.onSubmit();
    fixture.detectChanges();

    expect(component.form.controls.email.hasError('email')).toBe(true);
    expect(navigateSpy).not.toHaveBeenCalled();
    http.expectNone(`${base}/login`);
  });

  it('envía credenciales recortando email, preservando password, guarda la sesión y navega a /attendance', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const navigateSpy = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    component.form.setValue({
      email: '  educadora@example.test  ',
      password: '  synthetic-password  ',
    });

    const response: LoginResponse = {
      access_token: 'synthetic-access',
      refresh_token: 'synthetic-refresh',
      token_type: 'bearer',
      expires_in: 3600,
    };

    component.onSubmit();
    fixture.detectChanges();

    const request = http.expectOne(`${base}/login`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      email: 'educadora@example.test',
      password: '  synthetic-password  ',
    });

    request.flush(response);
    fixture.detectChanges();

    expect(session.session()).toEqual({
      accessToken: 'synthetic-access',
      refreshToken: 'synthetic-refresh',
      expiresIn: 3600,
    });
    expect(session.isAuthenticated()).toBe(true);
    expect(component.status()).toBe('idle');
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledWith('/attendance');
  });

  it('bloquea envíos duplicados mientras POST /login está en curso', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;
    const navigateSpy = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    component.form.setValue({
      email: 'educadora@example.test',
      password: 'synthetic-password',
    });

    component.onSubmit();
    fixture.detectChanges();

    expect(component.isSubmitting()).toBe(true);
    expect(component.status()).toBe('submitting');
    expect(element.querySelector('ion-spinner')).not.toBeNull();

    component.onSubmit();
    component.onSubmit();
    fixture.detectChanges();

    const request = http.expectOne(`${base}/login`);
    expect(request.request.method).toBe('POST');

    request.flush({
      access_token: 'synthetic-access',
      refresh_token: 'synthetic-refresh',
      token_type: 'bearer',
      expires_in: 3600,
    });
    fixture.detectChanges();

    expect(component.isSubmitting()).toBe(false);
    expect(component.status()).toBe('idle');
    expect(element.querySelector('ion-spinner')).toBeNull();
    expect(navigateSpy).toHaveBeenCalledTimes(1);
  });

  it('marca status error y conserva los valores del formulario ante un fallo de login', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const navigateSpy = jest.spyOn(router, 'navigateByUrl');

    component.form.setValue({
      email: 'educadora@example.test',
      password: 'wrong-password',
    });

    component.onSubmit();
    fixture.detectChanges();

    http.expectOne(`${base}/login`).flush(
      { error: 'Credenciales inválidas' },
      { status: 401, statusText: 'Unauthorized' },
    );
    fixture.detectChanges();

    expect(component.status()).toBe('error');
    expect(component.isSubmitting()).toBe(false);
    expect(component.form.getRawValue()).toEqual({
      email: 'educadora@example.test',
      password: 'wrong-password',
    });
    expect(session.session()).toBeNull();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('muestra validación inline accesible por campo para correo vacío/espacios, correo inválido y contraseña vacía/espacios', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;

    const getEmailInput = () =>
      element.querySelector('ion-input[formcontrolname="email"], ion-input[type="email"]');
    const getPasswordInput = () =>
      element.querySelector('ion-input[formcontrolname="password"], ion-input[type="password"]');

    expect(element.querySelector('.field-error')).toBeNull();
    expect(getEmailInput()?.getAttribute('aria-invalid')).toBeNull();
    expect(getPasswordInput()?.getAttribute('aria-invalid')).toBeNull();

    component.form.setValue({ email: '   ', password: '   ' });
    component.onSubmit();
    fixture.detectChanges();

    const emailErrorRequired = element.querySelector('#login-email-error');
    const passwordErrorRequired = element.querySelector('#login-password-error');

    expect(emailErrorRequired?.textContent?.trim()).toBe('Ingresa tu correo electrónico.');
    expect(emailErrorRequired?.getAttribute('role')).toBe('alert');
    expect(emailErrorRequired?.getAttribute('aria-live')).toBe('polite');
    expect(getEmailInput()?.getAttribute('aria-invalid')).toBe('true');
    expect(getEmailInput()?.getAttribute('aria-describedby')).toBe('login-email-error');

    expect(passwordErrorRequired?.textContent?.trim()).toBe('Ingresa tu contraseña.');
    expect(passwordErrorRequired?.getAttribute('role')).toBe('alert');
    expect(passwordErrorRequired?.getAttribute('aria-live')).toBe('polite');
    expect(getPasswordInput()?.getAttribute('aria-invalid')).toBe('true');
    expect(getPasswordInput()?.getAttribute('aria-describedby')).toBe('login-password-error');

    component.form.setValue({ email: 'correo-invalido', password: 'synthetic-password' });
    component.onSubmit();
    fixture.detectChanges();

    const emailErrorFormat = element.querySelector('#login-email-error');
    expect(emailErrorFormat?.textContent?.trim()).toBe('Ingresa un correo electrónico válido.');
    expect(getEmailInput()?.getAttribute('aria-invalid')).toBe('true');
    expect(getEmailInput()?.getAttribute('aria-describedby')).toBe('login-email-error');
    expect(element.querySelector('#login-password-error')).toBeNull();
    expect(getPasswordInput()?.getAttribute('aria-invalid')).toBeNull();
    expect(getPasswordInput()?.getAttribute('aria-describedby')).toBeNull();

    http.expectNone(`${base}/login`);
  });

  it('muestra banner accesible y mensaje amigable en HTTP 401 y HTTP 400 sin filtrar detalles del servidor', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;
    const navigateSpy = jest.spyOn(router, 'navigateByUrl');
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);

    try {
      for (const statusCode of [401, 400] as const) {
        component.form.setValue({
          email: 'educadora@example.test',
          password: 'wrong-password',
        });

        component.onSubmit();
        fixture.detectChanges();

        http.expectOne(`${base}/login`).flush(
          { error: 'JWT_SECRET leaked postgres error token=secret-123' },
          { status: statusCode, statusText: statusCode === 401 ? 'Unauthorized' : 'Bad Request' },
        );
        fixture.detectChanges();

        const banner = element.querySelector('.status-banner');
        expect(component.status()).toBe('error');
        expect(component.errorMessage()).toBe(
          'Correo o contraseña incorrectos, o tu cuenta no está habilitada.',
        );
        expect(component.isSubmitting()).toBe(false);
        expect(banner).not.toBeNull();
        expect(banner?.classList.contains('status-banner-error')).toBe(true);
        expect(banner?.getAttribute('role')).toBe('alert');
        expect(banner?.getAttribute('aria-live')).toBe('assertive');
        expect(banner?.textContent?.trim()).toBe(
          'Correo o contraseña incorrectos, o tu cuenta no está habilitada.',
        );
        expect(element.textContent).not.toContain('JWT_SECRET');
        expect(element.textContent).not.toContain('postgres');
        expect(element.textContent).not.toContain('secret-123');
        expect(component.form.getRawValue()).toEqual({
          email: 'educadora@example.test',
          password: 'wrong-password',
        });
        expect(session.session()).toBeNull();
        expect(navigateSpy).not.toHaveBeenCalled();
      }

      expect(errorSpy).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();
      expect(logSpy).not.toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
      warnSpy.mockRestore();
      logSpy.mockRestore();
    }
  });

  it('muestra mensaje de límite de intentos ante HTTP 429', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;
    const navigateSpy = jest.spyOn(router, 'navigateByUrl');

    component.form.setValue({
      email: 'educadora@example.test',
      password: 'synthetic-password',
    });

    component.onSubmit();
    fixture.detectChanges();

    http.expectOne(`${base}/login`).flush(
      { error: 'Rate limit exceeded: retry_after=120' },
      { status: 429, statusText: 'Too Many Requests' },
    );
    fixture.detectChanges();

    expect(component.status()).toBe('error');
    expect(component.errorMessage()).toBe(
      'Demasiados intentos de inicio de sesión. Espera unos minutos e intenta nuevamente.',
    );
    expect(element.querySelector('.status-banner')?.textContent?.trim()).toBe(
      'Demasiados intentos de inicio de sesión. Espera unos minutos e intenta nuevamente.',
    );
    expect(element.textContent).not.toContain('retry_after');
    expect(component.isSubmitting()).toBe(false);
    expect(component.form.getRawValue()).toEqual({
      email: 'educadora@example.test',
      password: 'synthetic-password',
    });
    expect(session.session()).toBeNull();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it.each([
    [500, 'Internal Server Error'],
    [502, 'Bad Gateway'],
  ])('muestra error genérico seguro ante HTTP %i', (statusCode, statusText) => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;
    const navigateSpy = jest.spyOn(router, 'navigateByUrl');

    component.form.setValue({
      email: 'educadora@example.test',
      password: 'synthetic-password',
    });

    component.onSubmit();
    fixture.detectChanges();

    http.expectOne(`${base}/login`).flush(
      { error: 'SUPABASE_SERVICE_ROLE_KEY missing stack trace at line 42' },
      { status: statusCode, statusText },
    );
    fixture.detectChanges();

    expect(component.status()).toBe('error');
    expect(component.errorMessage()).toBe(
      'No se pudo iniciar sesión en este momento. Intenta nuevamente.',
    );
    expect(element.querySelector('.status-banner')?.textContent?.trim()).toBe(
      'No se pudo iniciar sesión en este momento. Intenta nuevamente.',
    );
    expect(element.textContent).not.toContain('SUPABASE_SERVICE_ROLE_KEY');
    expect(element.textContent).not.toContain('stack trace');
    expect(component.isSubmitting()).toBe(false);
    expect(component.form.getRawValue()).toEqual({
      email: 'educadora@example.test',
      password: 'synthetic-password',
    });
    expect(session.session()).toBeNull();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('activa estado offline y conserva las entradas cuando la red falla (HTTP 0)', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;
    const navigateSpy = jest.spyOn(router, 'navigateByUrl');

    component.form.setValue({
      email: 'educadora@example.test',
      password: 'synthetic-password',
    });

    component.onSubmit();
    fixture.detectChanges();

    http.expectOne(`${base}/login`).error(new ProgressEvent('error'));
    fixture.detectChanges();

    const banner = element.querySelector('.status-banner');
    expect(component.status()).toBe('offline');
    expect(component.errorMessage()).toBe(
      'Sin conexión a internet. Verifica tu conexión e intenta nuevamente.',
    );
    expect(banner?.classList.contains('status-banner-offline')).toBe(true);
    expect(banner?.getAttribute('role')).toBe('alert');
    expect(banner?.getAttribute('aria-live')).toBe('assertive');
    expect(banner?.textContent?.trim()).toBe(
      'Sin conexión a internet. Verifica tu conexión e intenta nuevamente.',
    );
    expect(component.isSubmitting()).toBe(false);
    expect(component.form.getRawValue()).toEqual({
      email: 'educadora@example.test',
      password: 'synthetic-password',
    });
    expect(session.session()).toBeNull();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it.each([
    [
      'expires_in inválido (0)',
      {
        access_token: 'synthetic-access',
        refresh_token: 'synthetic-refresh',
        token_type: 'bearer',
        expires_in: 0,
      },
    ],
    [
      'campos faltantes',
      {
        access_token: 'synthetic-access',
      },
    ],
  ])('muestra error genérico seguro ante respuesta 200 inválida (%s)', (_label, invalidPayload) => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;
    const navigateSpy = jest.spyOn(router, 'navigateByUrl');

    component.form.setValue({
      email: 'educadora@example.test',
      password: 'synthetic-password',
    });

    component.onSubmit();
    fixture.detectChanges();

    http.expectOne(`${base}/login`).flush(invalidPayload);
    fixture.detectChanges();

    expect(component.status()).toBe('error');
    expect(component.errorMessage()).toBe(
      'No se pudo iniciar sesión en este momento. Intenta nuevamente.',
    );
    expect(element.querySelector('.status-banner')?.textContent?.trim()).toBe(
      'No se pudo iniciar sesión en este momento. Intenta nuevamente.',
    );
    expect(element.textContent).not.toContain('synthetic-access');
    expect(component.isSubmitting()).toBe(false);
    expect(component.form.getRawValue()).toEqual({
      email: 'educadora@example.test',
      password: 'synthetic-password',
    });
    expect(session.session()).toBeNull();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('limpia el banner al editar correo o contraseña y permite reintentar exitosamente', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;
    const navigateSpy = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    component.form.setValue({
      email: 'educadora@example.test',
      password: 'wrong-password',
    });

    component.onSubmit();
    fixture.detectChanges();

    http.expectOne(`${base}/login`).flush(
      { error: 'Credenciales inválidas' },
      { status: 401, statusText: 'Unauthorized' },
    );
    fixture.detectChanges();

    expect(element.querySelector('.status-banner')).not.toBeNull();

    component.form.controls.email.setValue('educadora2@example.test');
    fixture.detectChanges();

    expect(component.errorMessage()).toBeNull();
    expect(component.status()).toBe('idle');
    expect(element.querySelector('.status-banner')).toBeNull();

    component.onSubmit();
    fixture.detectChanges();

    http.expectOne(`${base}/login`).error(new ProgressEvent('error'));
    fixture.detectChanges();

    expect(component.status()).toBe('offline');
    expect(element.querySelector('.status-banner')).not.toBeNull();

    component.form.controls.password.setValue('correct-password');
    fixture.detectChanges();

    expect(component.errorMessage()).toBeNull();
    expect(component.status()).toBe('idle');
    expect(element.querySelector('.status-banner')).toBeNull();

    component.onSubmit();
    fixture.detectChanges();

    expect(component.isSubmitting()).toBe(true);
    expect(component.errorMessage()).toBeNull();

    http.expectOne(`${base}/login`).flush({
      access_token: 'synthetic-access',
      refresh_token: 'synthetic-refresh',
      token_type: 'bearer',
      expires_in: 3600,
    });
    fixture.detectChanges();

    expect(component.status()).toBe('idle');
    expect(component.errorMessage()).toBeNull();
    expect(element.querySelector('.status-banner')).toBeNull();
    expect(session.isAuthenticated()).toBe(true);
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledWith('/attendance');
  });

  it('limpia el banner previo al iniciar un nuevo reintento sin editar campos', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;
    const navigateSpy = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    component.form.setValue({
      email: 'educadora@example.test',
      password: 'synthetic-password',
    });

    component.onSubmit();
    fixture.detectChanges();

    http.expectOne(`${base}/login`).error(new ProgressEvent('error'));
    fixture.detectChanges();

    expect(component.status()).toBe('offline');
    expect(element.querySelector('.status-banner')).not.toBeNull();

    component.onSubmit();
    fixture.detectChanges();

    expect(component.status()).toBe('submitting');
    expect(component.errorMessage()).toBeNull();
    expect(element.querySelector('.status-banner')).toBeNull();

    http.expectOne(`${base}/login`).flush({
      access_token: 'synthetic-access',
      refresh_token: 'synthetic-refresh',
      token_type: 'bearer',
      expires_in: 3600,
    });
    fixture.detectChanges();

    expect(session.isAuthenticated()).toBe(true);
    expect(navigateSpy).toHaveBeenCalledWith('/attendance');
  });
});
