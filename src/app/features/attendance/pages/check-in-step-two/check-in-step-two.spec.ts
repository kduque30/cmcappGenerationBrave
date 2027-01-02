import { DOCUMENT } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { API_BASE_URL } from '@core/config/api-base-url';
import { apiInterceptor } from '@core/http/api.interceptor';
import { provideIonicAngular } from '@ionic/angular/provide';
import { DailyAttendance } from '@shared/models/attendance';
import { ChildSearchItem } from '@shared/models/child-search';
import { AttendanceFacade, getPanamaTodayIsoDate } from '../../data/attendance.facade';
import { CheckInStepTwoPage, UUID_PATTERN } from './check-in-step-two';

@Component({
  standalone: true,
  template: '<p>Buscar infante stub</p>',
})
class SearchStubPage {}

const VALID_CHILD_ID = '11111111-1111-4111-8111-111111111101';
const SECOND_CHILD_ID = '11111111-1111-4111-8111-111111111102';
const VALID_CONTACT_ID = '22222222-2222-4222-8222-222222222201';

describe('CheckInStepTwoPage', () => {
  let base: string;
  let http: HttpTestingController;
  let router: Router;
  let facade: AttendanceFacade;
  let harness: RouterTestingHarness;

  function makeChild(overrides: Partial<ChildSearchItem> = {}): ChildSearchItem {
    return {
      id: VALID_CHILD_ID,
      firstName: 'Sofía',
      middleName: 'Valentina',
      lastName: 'Morales',
      secondLastName: 'Mendoza',
      age: 3,
      inClass: false,
      deliveryContactId: null,
      contacts: [
        {
          id: VALID_CONTACT_ID,
          firstName: 'Carla',
          middleName: null,
          lastName: 'Mendoza',
          secondLastName: null,
          phone: '6000-1111',
          relationship: { id: 1, name: 'madre' },
        },
      ],
      ...overrides,
    };
  }

  function makeDaily(entries: DailyAttendance['data'] = []): DailyAttendance {
    return {
      date: getPanamaTodayIsoDate(),
      data: entries,
    };
  }

  function expectLoadRequests(childId: string) {
    const childReq = http.expectOne(
      (req) => req.url === `${base}/search-children` && req.params.get('searchId') === childId,
    );
    const dailyReq = http.expectOne(
      (req) =>
        req.url === `${base}/daily-attendance` &&
        req.params.get('date') === getPanamaTodayIsoDate(),
    );
    return { childReq, dailyReq };
  }

  function flushChildLoad(
    childId: string,
    child: ChildSearchItem,
    daily: DailyAttendance = makeDaily(),
  ): void {
    const { childReq, dailyReq } = expectLoadRequests(childId);
    expect(childReq.request.method).toBe('GET');
    expect(dailyReq.request.method).toBe('GET');
    childReq.flush(child);
    dailyReq.flush(daily);
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CheckInStepTwoPage, SearchStubPage],
      providers: [
        provideIonicAngular(),
        provideRouter([
          { path: 'attendance/check-in', component: SearchStubPage },
          { path: 'attendance/check-in-missing', component: CheckInStepTwoPage },
          { path: 'attendance/check-in/:childId', component: CheckInStepTwoPage },
        ]),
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
    facade = TestBed.inject(AttendanceFacade);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    http.verify();
  });

  it('valida correctamente el formato UUID con UUID_PATTERN', () => {
    expect(UUID_PATTERN.test(VALID_CHILD_ID)).toBe(true);
    expect(UUID_PATTERN.test(VALID_CHILD_ID.toUpperCase())).toBe(true);
    expect(UUID_PATTERN.test('no-es-uuid')).toBe(false);
    expect(UUID_PATTERN.test('11111111-1111-4111-8111-11111111110g')).toBe(false);
    expect(UUID_PATTERN.test('')).toBe(false);
  });

  it('muestra encabezado y subtítulo de Paso 2 de 2', async () => {
    const loadSpy = jest.spyOn(facade, 'loadChildById');
    await harness.navigateByUrl('/attendance/check-in/no-es-uuid', CheckInStepTwoPage);
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    expect(element.querySelector('.gv')?.textContent?.trim()).toBe('GV');
    expect(element.querySelector('h1')?.textContent?.trim()).toBe('Generación de Valientes');
    expect(element.textContent).toContain('Registro de asistencia · Paso 2 de 2');
    const headerBackButton = element.querySelector('ion-button.back') as HTMLElement | null;
    expect(headerBackButton).not.toBeNull();
    const backAriaLabel =
      headerBackButton?.getAttribute('aria-label') ??
      headerBackButton?.shadowRoot?.querySelector('button')?.getAttribute('aria-label');
    expect(backAriaLabel).toBe('Volver a buscar infante');
    expect(loadSpy).not.toHaveBeenCalled();
  });

  it.each(['no-es-uuid', '12345', '11111111-1111-4111-8111-11111111110g'])(
    'rechaza UUID inválido (%s) sin realizar llamadas HTTP',
    async (invalidId) => {
      const loadSpy = jest.spyOn(facade, 'loadChildById');
      const component = await harness.navigateByUrl(
        `/attendance/check-in/${invalidId}`,
        CheckInStepTwoPage,
      );
      harness.detectChanges();

      expect(component.invalidChildId()).toBe(true);
      expect(loadSpy).not.toHaveBeenCalled();
      http.expectNone(`${base}/search-children`);
      http.expectNone(`${base}/daily-attendance`);

      const element = harness.routeNativeElement as HTMLElement;
      expect(element.querySelector('[role="alert"]')?.textContent).toContain(
        'identificador válido',
      );
      const backButton = Array.from(element.querySelectorAll('ion-button')).find((button) =>
        button.textContent?.includes('Volver a buscar infante'),
      );
      expect(backButton).toBeDefined();
    },
  );

  it('muestra error y no realiza llamadas HTTP cuando falta el parámetro :childId', async () => {
    const loadSpy = jest.spyOn(facade, 'loadChildById');
    const component = await harness.navigateByUrl(
      '/attendance/check-in-missing',
      CheckInStepTwoPage,
    );
    harness.detectChanges();

    expect(component.invalidChildId()).toBe(true);
    expect(component.childId()).toBeNull();
    expect(loadSpy).not.toHaveBeenCalled();
    http.expectNone(`${base}/search-children`);
    http.expectNone(`${base}/daily-attendance`);

    component.ionViewWillEnter();
    expect(loadSpy).not.toHaveBeenCalled();
    http.expectNone(`${base}/search-children`);
    http.expectNone(`${base}/daily-attendance`);
  });

  it('carga datos con UUID válido y muestra los 4 campos de nombre y edad en solo lectura', async () => {
    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );
    harness.detectChanges();

    expect(component.invalidChildId()).toBe(false);
    expect(component.selectedChildStatus()).toBe('loading');
    expect((harness.routeNativeElement as HTMLElement).querySelector('app-request-state')).not.toBeNull();

    flushChildLoad(VALID_CHILD_ID, makeChild());
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    const section = element.querySelector('[data-testid="child-readonly-section"]');
    expect(section).not.toBeNull();
    expect(section?.querySelector('h2')?.textContent?.trim()).toBe('Datos del infante');
    expect(section?.querySelectorAll('input, ion-input, textarea')).toHaveLength(0);

    expect(section?.querySelector('[data-field="firstName"] dd')?.textContent?.trim()).toBe('Sofía');
    expect(section?.querySelector('[data-field="middleName"] dd')?.textContent?.trim()).toBe(
      'Valentina',
    );
    expect(section?.querySelector('[data-field="lastName"] dd')?.textContent?.trim()).toBe(
      'Morales',
    );
    expect(section?.querySelector('[data-field="secondLastName"] dd')?.textContent?.trim()).toBe(
      'Mendoza',
    );
    expect(section?.querySelector('[data-field="age"] dd')?.textContent?.trim()).toBe('3 años');
    expect(section?.querySelector('.full-name')?.textContent?.trim()).toBe(
      'Sofía Valentina Morales Mendoza',
    );
    expect(section?.querySelector('.badge')?.textContent?.trim()).toBe('Pendiente');
  });

  it('muestra "—" cuando middleName y secondLastName son null y formatea estados En aula y Retirado', async () => {
    await harness.navigateByUrl(`/attendance/check-in/${VALID_CHILD_ID}`, CheckInStepTwoPage);
    flushChildLoad(
      VALID_CHILD_ID,
      makeChild({
        middleName: null,
        secondLastName: null,
        age: 1,
        inClass: true,
        deliveryContactId: VALID_CONTACT_ID,
      }),
    );
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    expect(element.querySelector('[data-field="middleName"] dd')?.textContent?.trim()).toBe('—');
    expect(element.querySelector('[data-field="secondLastName"] dd')?.textContent?.trim()).toBe(
      '—',
    );
    expect(element.querySelector('[data-field="age"] dd')?.textContent?.trim()).toBe('1 año');
    expect(element.querySelector('.full-name')?.textContent?.trim()).toBe('Sofía Morales');
    expect(element.querySelector('.badge')?.textContent?.trim()).toBe('En aula');

    await harness.navigateByUrl(`/attendance/check-in/${SECOND_CHILD_ID}`, CheckInStepTwoPage);
    flushChildLoad(
      SECOND_CHILD_ID,
      makeChild({
        id: SECOND_CHILD_ID,
        firstName: 'Mateo',
        middleName: null,
        lastName: 'Pérez',
        secondLastName: null,
        age: 2,
        inClass: false,
      }),
      makeDaily([
        {
          childId: SECOND_CHILD_ID,
          firstName: 'Mateo',
          middleName: null,
          lastName: 'Pérez',
          secondLastName: null,
          inClass: false,
          createdAt: '2027-01-02T13:00:00Z',
          checkedOutAt: '2027-01-02T17:00:00Z',
          pickupContactId: VALID_CONTACT_ID,
        },
      ]),
    );
    harness.detectChanges();

    expect(element.querySelector('.badge')?.textContent?.trim()).toBe('Retirado');
  });

  it('muestra estado notFound ante 404 y permite volver a /attendance/check-in', async () => {
    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );
    const { childReq, dailyReq } = expectLoadRequests(VALID_CHILD_ID);
    dailyReq.flush(makeDaily());
    childReq.flush({ error: 'Not found' }, { status: 404, statusText: 'Not Found' });
    harness.detectChanges();

    expect(component.selectedChildStatus()).toBe('notFound');
    const element = harness.routeNativeElement as HTMLElement;
    expect(element.textContent).toContain('Infante no encontrado');
    expect(element.textContent).toContain('No se encontró el infante solicitado.');

    const backButton = Array.from(element.querySelectorAll('ion-button')).find((button) =>
      button.textContent?.includes('Volver a buscar infante'),
    );
    expect(backButton).toBeDefined();
    backButton?.click();
    await harness.fixture.whenStable();

    expect(router.url).toBe('/attendance/check-in');
  });

  it('maneja estados error, offline y aviso cuando falla /daily-attendance con reintento', async () => {
    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );

    const errorReqs = expectLoadRequests(VALID_CHILD_ID);
    errorReqs.dailyReq.flush(makeDaily());
    errorReqs.childReq.flush(
      { error: 'Server error' },
      { status: 500, statusText: 'Internal Server Error' },
    );
    harness.detectChanges();

    expect(component.selectedChildStatus()).toBe('error');
    const element = harness.routeNativeElement as HTMLElement;
    expect(element.querySelector('app-request-state')).not.toBeNull();
    expect(element.textContent).toContain('No se pudo cargar la información del infante.');

    component.onRetry();
    const offlineReqs = expectLoadRequests(VALID_CHILD_ID);
    offlineReqs.childReq.error(new ProgressEvent('error'));
    expect(offlineReqs.dailyReq.cancelled).toBe(true);
    harness.detectChanges();

    expect(component.selectedChildStatus()).toBe('offline');
    expect(element.textContent).toContain('Sin conexión');

    component.onRetry();
    const partialReqs = expectLoadRequests(VALID_CHILD_ID);
    partialReqs.childReq.flush(makeChild());
    partialReqs.dailyReq.flush(
      { error: 'Daily unavailable' },
      { status: 500, statusText: 'Internal Server Error' },
    );
    harness.detectChanges();

    expect(component.selectedChildStatus()).toBe('ready');
    expect(component.dailyLoadFailed()).toBe(true);
    expect(element.querySelector('.banner.warn[role="alert"]')).not.toBeNull();
    expect(element.querySelector('.badge')?.textContent?.trim()).toBe('Estado desconocido');
  });

  it('ionViewWillEnter refresca los datos cuando :childId es un UUID válido', async () => {
    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );
    flushChildLoad(VALID_CHILD_ID, makeChild({ inClass: false }));
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    expect(element.querySelector('.badge')?.textContent?.trim()).toBe('Pendiente');

    component.ionViewWillEnter();
    flushChildLoad(
      VALID_CHILD_ID,
      makeChild({ inClass: true, deliveryContactId: VALID_CONTACT_ID }),
    );
    harness.detectChanges();

    expect(element.querySelector('.badge')?.textContent?.trim()).toBe('En aula');
  });

  it('botón volver del encabezado navega a /attendance/check-in', async () => {
    await harness.navigateByUrl(`/attendance/check-in/${VALID_CHILD_ID}`, CheckInStepTwoPage);
    flushChildLoad(VALID_CHILD_ID, makeChild());
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    const headerBackButton = element.querySelector('ion-button.back') as HTMLElement | null;
    expect(headerBackButton).not.toBeNull();
    const backAriaLabel =
      headerBackButton?.getAttribute('aria-label') ??
      headerBackButton?.shadowRoot?.querySelector('button')?.getAttribute('aria-label');
    expect(backAriaLabel).toBe('Volver a buscar infante');
    headerBackButton?.click();
    await harness.fixture.whenStable();

    expect(router.url).toBe('/attendance/check-in');
  });

  it('oculta datos previos y no hace HTTP si el parámetro cambia de válido a inválido', async () => {
    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );
    flushChildLoad(VALID_CHILD_ID, makeChild());
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    expect(element.querySelector('[data-testid="child-readonly-section"]')).not.toBeNull();

    await harness.navigateByUrl('/attendance/check-in/uuid-invalido', CheckInStepTwoPage);
    harness.detectChanges();

    expect(component.invalidChildId()).toBe(true);
    expect(element.querySelector('[data-testid="child-readonly-section"]')).toBeNull();
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('identificador válido');
    http.expectNone(`${base}/search-children`);
    http.expectNone(`${base}/daily-attendance`);
  });
});
