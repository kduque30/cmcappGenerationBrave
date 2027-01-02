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
import { RelationshipType } from '@shared/models/api';
import { Attendance, DailyAttendance } from '@shared/models/attendance';
import { ChildSearchContact, ChildSearchItem } from '@shared/models/child-search';
import {
  AttendanceFacade,
  MAX_CHILD_CONTACTS,
  getPanamaTodayIsoDate,
} from '../../data/attendance.facade';
import { CheckInStepTwoPage, UUID_PATTERN } from './check-in-step-two';

@Component({
  selector: 'app-search-stub',
  standalone: true,
  template: '<p>Buscar infante stub</p>',
})
class SearchStubPage {}

@Component({
  selector: 'app-control-door-stub',
  standalone: true,
  template: '<p>Control de puerta stub</p>',
})
class ControlDoorStubPage {}

const VALID_CHILD_ID = '11111111-1111-4111-8111-111111111101';
const SECOND_CHILD_ID = '11111111-1111-4111-8111-111111111102';
const VALID_CONTACT_ID = '22222222-2222-4222-8222-222222222201';
const CREATED_CONTACT_ID = '22222222-2222-4222-8222-222222222299';
const DEFAULT_RELATIONSHIP_TYPES: RelationshipType[] = [
  { id: 1, name: 'madre' },
  { id: 2, name: 'padre' },
  { id: 3, name: 'abuela' },
];

describe('CheckInStepTwoPage', () => {
  let base: string;
  let http: HttpTestingController;
  let router: Router;
  let facade: AttendanceFacade;
  let harness: RouterTestingHarness;

  function makeContact(overrides: Partial<ChildSearchContact> = {}): ChildSearchContact {
    return {
      id: VALID_CONTACT_ID,
      firstName: 'Carla',
      middleName: null,
      lastName: 'Mendoza',
      secondLastName: null,
      phone: '6000-1111',
      relationship: { id: 1, name: 'madre' },
      ...overrides,
    };
  }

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
      contacts: [makeContact()],
      ...overrides,
    };
  }

  function makeDaily(entries: DailyAttendance['data'] = []): DailyAttendance {
    return {
      date: getPanamaTodayIsoDate(),
      data: entries,
    };
  }

  function makeAttendance(overrides: Partial<Attendance> = {}): Attendance {
    return {
      childId: VALID_CHILD_ID,
      classDate: getPanamaTodayIsoDate(),
      attendanceCode: 'AB12CD',
      deliveryContactId: VALID_CONTACT_ID,
      pickupContactId: null,
      inClass: true,
      createdAt: '2027-01-02T14:35:00Z',
      checkedOutAt: null,
      ...overrides,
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

  function flushRelationshipTypes(data: RelationshipType[] = DEFAULT_RELATIONSHIP_TYPES): void {
    const req = http.expectOne(`${base}/relationship-types`);
    expect(req.request.method).toBe('GET');
    req.flush({ data });
  }

  function flushChildLoad(
    childId: string,
    child: ChildSearchItem,
    daily: DailyAttendance = makeDaily(),
    flushRelationships = true,
  ): void {
    const { childReq, dailyReq } = expectLoadRequests(childId);
    expect(childReq.request.method).toBe('GET');
    expect(dailyReq.request.method).toBe('GET');
    childReq.flush(child);
    dailyReq.flush(daily);
    if (flushRelationships) {
      flushRelationshipTypes();
    }
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CheckInStepTwoPage, SearchStubPage, ControlDoorStubPage],
      providers: [
        provideIonicAngular(),
        provideRouter([
          { path: 'attendance', component: ControlDoorStubPage },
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
      http.expectNone(`${base}/relationship-types`);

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
    http.expectNone(`${base}/relationship-types`);

    component.ionViewWillEnter();
    component.ionViewWillEnter();
    expect(loadSpy).not.toHaveBeenCalled();
    http.expectNone(`${base}/search-children`);
    http.expectNone(`${base}/daily-attendance`);
    http.expectNone(`${base}/relationship-types`);
  });

  it('carga datos con UUID válido y muestra los 4 campos de nombre y edad en solo lectura', async () => {
    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );
    harness.detectChanges();

    expect(component.invalidChildId()).toBe(false);
    expect(component.selectedChildStatus()).toBe('loading');
    expect(
      (harness.routeNativeElement as HTMLElement).querySelector('app-request-state'),
    ).not.toBeNull();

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
      false,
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
    flushRelationshipTypes();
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
    flushRelationshipTypes();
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

  it('no duplica HTTP en la primera entrada de ionViewWillEnter y refresca en re-entradas posteriores', async () => {
    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );
    flushChildLoad(VALID_CHILD_ID, makeChild({ inClass: false }));
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    expect(element.querySelector('.badge')?.textContent?.trim()).toBe('Pendiente');

    component.ionViewWillEnter();
    http.expectNone(`${base}/search-children`);
    http.expectNone(`${base}/daily-attendance`);

    component.ionViewWillEnter();
    flushChildLoad(
      VALID_CHILD_ID,
      makeChild({ inClass: true, deliveryContactId: VALID_CONTACT_ID }),
      makeDaily(),
      false,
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

  it('permite elegir contacto existente, confirma ingreso y muestra estado En aula, hora Panamá y código generado', async () => {
    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );
    flushChildLoad(
      VALID_CHILD_ID,
      makeChild({
        contacts: [
          makeContact({ id: VALID_CONTACT_ID, phone: null }),
          makeContact({
            id: CREATED_CONTACT_ID,
            firstName: 'Andrés',
            lastName: 'Morales',
            phone: '6222-3333',
            relationship: { id: 2, name: 'padre' },
          }),
        ],
      }),
    );
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    const radioGroup = element.querySelector('[role="radiogroup"]');
    expect(radioGroup).not.toBeNull();
    expect(radioGroup?.textContent).toContain('Carla Mendoza');
    expect(radioGroup?.textContent).toContain('madre');
    expect(radioGroup?.textContent).toContain('Tel. —');

    const confirmBtn = element.querySelector(
      '[data-testid="confirm-check-in-btn"]',
    ) as HTMLIonButtonElement;
    expect(confirmBtn.disabled).toBe(true);

    const firstRadio = element.querySelector(
      `[data-contact-id="${VALID_CONTACT_ID}"] input[type="radio"]`,
    ) as HTMLInputElement;
    firstRadio.checked = true;
    firstRadio.dispatchEvent(new Event('change'));
    harness.detectChanges();

    expect(component.selectedContactId()).toBe(VALID_CONTACT_ID);
    expect(confirmBtn.disabled).toBe(false);

    confirmBtn.click();
    harness.detectChanges();

    expect(component.checkInStatus()).toBe('submitting');
    expect(confirmBtn.disabled).toBe(true);
    expect(confirmBtn.querySelector('ion-spinner')).not.toBeNull();

    const saveReq = http.expectOne(`${base}/save-attendance`);
    expect(saveReq.request.method).toBe('PUT');
    expect(saveReq.request.body).toEqual(
      expect.objectContaining({
        action: 'checkIn',
        childId: VALID_CHILD_ID,
        deliveryContactId: VALID_CONTACT_ID,
        attendanceCode: expect.stringMatching(/^[A-Za-z0-9]{1,8}$/),
      }),
    );
    const sentCode = (saveReq.request.body as { attendanceCode: string }).attendanceCode;
    saveReq.flush(
      makeAttendance({
        attendanceCode: sentCode,
        createdAt: '2027-01-02T14:35:00Z',
        deliveryContactId: VALID_CONTACT_ID,
      }),
    );
    harness.detectChanges();

    const successCard = element.querySelector('[data-testid="check-in-success-card"]');
    expect(successCard).not.toBeNull();
    expect(successCard?.querySelector('.badge')?.textContent?.trim()).toBe('En aula');
    expect(
      successCard?.querySelector('[data-testid="confirmed-attendance-code"]')?.textContent?.trim(),
    ).toBe(sentCode);
    expect(successCard?.textContent).toContain('Entrega este código a la familia para el retiro.');
    expect(successCard?.querySelector('[data-field="checkInTime"] dd')?.textContent?.trim()).toBe(
      '09:35',
    );
    expect(
      successCard?.querySelector('[data-field="deliveryContact"] dd')?.textContent?.trim(),
    ).toBe('Carla Mendoza');

    const goDoorBtn = Array.from(successCard?.querySelectorAll('ion-button') ?? []).find((btn) =>
      btn.textContent?.includes('Ir al Control de Puerta'),
    );
    const registerAnotherBtn = Array.from(successCard?.querySelectorAll('ion-button') ?? []).find(
      (btn) => btn.textContent?.includes('Registrar otro ingreso'),
    );
    expect(goDoorBtn).toBeDefined();
    expect(registerAnotherBtn).toBeDefined();
    goDoorBtn?.click();
    await harness.fixture.whenStable();
    expect(router.url).toBe('/attendance');
  });

  it('muestra aviso para agregar contacto cuando el infante no tiene contactos', async () => {
    await harness.navigateByUrl(`/attendance/check-in/${VALID_CHILD_ID}`, CheckInStepTwoPage);
    flushChildLoad(VALID_CHILD_ID, makeChild({ contacts: [] }));
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    expect(element.textContent).toContain('aún no tiene contactos autorizados');
    const confirmBtn = element.querySelector(
      '[data-testid="confirm-check-in-btn"]',
    ) as HTMLIonButtonElement;
    expect(confirmBtn.disabled).toBe(true);
  });

  it('crea nuevo contacto autorizado, encadena PUT /save-attendance y muestra código generado', async () => {
    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );
    flushChildLoad(VALID_CHILD_ID, makeChild());
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    const addBtn = element.querySelector(
      '[data-testid="add-new-contact-btn"]',
    ) as HTMLIonButtonElement;
    addBtn.click();
    harness.detectChanges();

    expect(component.mode()).toBe('new');
    const select = element.querySelector('ion-select');
    expect(select?.getAttribute('interface')).toBe('popover');
    expect(element.querySelectorAll('ion-select-option')).toHaveLength(3);

    component.newContactForm.setValue({
      firstName: '  Lucía  ',
      middleName: '   ',
      lastName: '  Vega ',
      secondLastName: '',
      phone: '  6555-7777  ',
      relationshipTypeId: 3,
    });
    harness.detectChanges();

    component.onSubmitNewContact();
    harness.detectChanges();

    expect(component.createContactStatus()).toBe('submitting');
    const createReq = http.expectOne(`${base}/create-contact`);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({
      childId: VALID_CHILD_ID,
      firstName: 'Lucía',
      middleName: null,
      lastName: 'Vega',
      secondLastName: null,
      phone: '6555-7777',
      relationshipTypeId: 3,
    });
    createReq.flush({ contact_id: CREATED_CONTACT_ID });

    const saveReq = http.expectOne(`${base}/save-attendance`);
    expect(saveReq.request.method).toBe('PUT');
    expect(saveReq.request.body).toEqual(
      expect.objectContaining({
        action: 'checkIn',
        childId: VALID_CHILD_ID,
        deliveryContactId: CREATED_CONTACT_ID,
      }),
    );
    saveReq.flush(
      makeAttendance({
        attendanceCode: 'ZX98CV',
        deliveryContactId: CREATED_CONTACT_ID,
        createdAt: '2027-01-02T15:05:00Z',
      }),
    );
    harness.detectChanges();

    expect(component.selectedContactId()).toBe(CREATED_CONTACT_ID);
    expect(component.mode()).toBe('existing');
    expect(
      element.querySelector('[data-testid="confirmed-attendance-code"]')?.textContent?.trim(),
    ).toBe('ZX98CV');
    expect(element.querySelector('[data-field="deliveryContact"] dd')?.textContent?.trim()).toBe(
      'Lucía Vega',
    );
    expect(element.querySelector('[data-field="checkInTime"] dd')?.textContent?.trim()).toBe(
      '10:05',
    );

    // Flush background refresh triggered by AttendanceFacade.refreshContactsAfterCreate
    const refreshReq = http.expectOne(
      (req) =>
        req.url === `${base}/search-children` && req.params.get('searchId') === VALID_CHILD_ID,
    );
    refreshReq.flush(
      makeChild({
        inClass: true,
        deliveryContactId: CREATED_CONTACT_ID,
        contacts: [
          makeContact(),
          makeContact({
            id: CREATED_CONTACT_ID,
            firstName: 'Lucía',
            lastName: 'Vega',
            phone: '6555-7777',
            relationship: { id: 3, name: 'abuela' },
          }),
        ],
      }),
    );
    harness.detectChanges();
    expect(element.querySelector('[data-field="deliveryContact"] dd')?.textContent?.trim()).toBe(
      'Lucía Vega',
    );
  });

  it('valida campos obligatorios y teléfono duplicado en el formulario de nuevo contacto', async () => {
    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );
    flushChildLoad(VALID_CHILD_ID, makeChild({ contacts: [makeContact({ phone: '6000-1111' })] }));
    harness.detectChanges();

    component.onSelectNewMode();
    harness.detectChanges();

    component.newContactForm.setValue({
      firstName: '   ',
      middleName: '',
      lastName: '',
      secondLastName: '',
      phone: '  6000-1111  ',
      relationshipTypeId: null,
    });
    component.onSubmitNewContact();
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    expect(component.newContactForm.controls.firstName.invalid).toBe(true);
    expect(component.newContactForm.controls.lastName.invalid).toBe(true);
    expect(component.newContactForm.controls.relationshipTypeId.invalid).toBe(true);
    expect(component.newContactForm.controls.phone.errors).toEqual({ duplicatePhone: true });
    expect(element.textContent).toContain('Ingresa el primer nombre del contacto.');
    expect(element.textContent).toContain('Ingresa el primer apellido del contacto.');
    expect(element.textContent).toContain('Selecciona el parentesco del contacto.');
    expect(element.textContent).toContain(
      'Este teléfono ya está asociado a otro contacto de este infante.',
    );
    http.expectNone(`${base}/create-contact`);
  });

  it('bloquea agregar nuevo contacto cuando el infante ya tiene 10 contactos', async () => {
    const tenContacts = Array.from({ length: MAX_CHILD_CONTACTS }, (_, index) =>
      makeContact({
        id: `22222222-2222-4222-8222-2222222222${String(index).padStart(2, '0')}`,
        firstName: `Contacto ${index + 1}`,
        phone: `6000-00${String(index).padStart(2, '0')}`,
      }),
    );

    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );
    flushChildLoad(VALID_CHILD_ID, makeChild({ contacts: tenContacts }));
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    expect(component.isContactLimitReached()).toBe(true);
    expect(element.querySelector('[data-testid="contact-limit-banner"]')?.textContent).toContain(
      'límite de 10 contactos autorizados',
    );
    const addBtn = element.querySelector(
      '[data-testid="add-new-contact-btn"]',
    ) as HTMLIonButtonElement;
    expect(addBtn.disabled).toBe(true);

    component.onSelectNewMode();
    expect(component.mode()).toBe('existing');
  });

  it('muestra recuperación T029 (checking, uncertain, recoveryContacts) y permite usar contacto recuperado o reintentar manualmente', async () => {
    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );
    flushChildLoad(VALID_CHILD_ID, makeChild());
    harness.detectChanges();

    component.onSelectNewMode();
    component.newContactForm.setValue({
      firstName: 'Ana',
      middleName: 'María',
      lastName: 'Gómez',
      secondLastName: 'Ruiz',
      phone: '6888-9999',
      relationshipTypeId: 3,
    });
    harness.detectChanges();

    component.onSubmitNewContact();
    const createReq1 = http.expectOne(`${base}/create-contact`);
    createReq1.flush({ error: 'Timeout' }, { status: 500, statusText: 'Internal Server Error' });
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    expect(component.createContactStatus()).toBe('checking');
    expect(element.querySelector('[data-testid="create-contact-checking"]')?.textContent).toContain(
      'Comprobando contactos actuales…',
    );
    expect(component.newContactForm.controls.firstName.value).toBe('Ana');

    const checkReq = http.expectOne(
      (req) =>
        req.url === `${base}/search-children` && req.params.get('searchId') === VALID_CHILD_ID,
    );
    const recoveredContact = makeContact({
      id: CREATED_CONTACT_ID,
      firstName: 'Ana',
      middleName: 'María',
      lastName: 'Gómez',
      secondLastName: 'Ruiz',
      phone: '6888-9999',
      relationship: { id: 3, name: 'abuela' },
    });
    checkReq.flush(makeChild({ contacts: [makeContact(), recoveredContact] }));
    harness.detectChanges();

    expect(component.createContactStatus()).toBe('uncertain');
    expect(element.querySelector('[data-testid="create-contact-uncertain"]')).not.toBeNull();
    expect(element.querySelector('[data-testid="recovery-contacts-list"]')?.textContent).toContain(
      'Ana María Gómez Ruiz',
    );
    expect(component.newContactForm.controls.firstName.value).toBe('Ana');
    expect(component.newContactForm.controls.lastName.value).toBe('Gómez');
    expect(element.querySelector('[data-testid="submit-new-contact-btn"]')).toBeNull();

    // No automatic retry happened
    http.expectNone(`${base}/create-contact`);

    // Manual retry sends preserved draft again
    const retryBtn = element.querySelector(
      '[data-testid="manual-retry-contact-btn"]',
    ) as HTMLIonButtonElement;
    retryBtn.click();
    const createReq2 = http.expectOne(`${base}/create-contact`);
    expect(createReq2.request.body).toEqual({
      childId: VALID_CHILD_ID,
      firstName: 'Ana',
      middleName: 'María',
      lastName: 'Gómez',
      secondLastName: 'Ruiz',
      phone: '6888-9999',
      relationshipTypeId: 3,
    });
    createReq2.flush({ error: 'Network error' }, { status: 0, statusText: 'Unknown Error' });
    const checkReq2 = http.expectOne(
      (req) =>
        req.url === `${base}/search-children` && req.params.get('searchId') === VALID_CHILD_ID,
    );
    checkReq2.error(new ProgressEvent('error'));
    harness.detectChanges();

    expect(component.recoveryCheckFailed()).toBe(true);
    expect(element.textContent).toContain('se muestran los últimos contactos cargados');

    // Selecting a recovered contact dismisses uncertain state and submits check-in directly
    const useContactBtn = element.querySelector(
      `[data-recovery-contact-id="${CREATED_CONTACT_ID}"] ion-button`,
    ) as HTMLIonButtonElement;
    useContactBtn.click();

    const saveReq = http.expectOne(`${base}/save-attendance`);
    expect(saveReq.request.body).toEqual(
      expect.objectContaining({
        action: 'checkIn',
        childId: VALID_CHILD_ID,
        deliveryContactId: CREATED_CONTACT_ID,
      }),
    );
    saveReq.flush(
      makeAttendance({
        attendanceCode: 'REC123',
        deliveryContactId: CREATED_CONTACT_ID,
      }),
    );
    harness.detectChanges();

    expect(component.createContactStatus()).toBe('idle');
    expect(
      element.querySelector('[data-testid="confirmed-attendance-code"]')?.textContent?.trim(),
    ).toBe('REC123');
  });

  it('conserva datos del formulario en error definitivo 409 y permite cancelar estado incierto', async () => {
    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );
    flushChildLoad(VALID_CHILD_ID, makeChild());
    harness.detectChanges();

    component.onSelectNewMode();
    component.newContactForm.setValue({
      firstName: 'Pedro',
      middleName: '',
      lastName: 'Rojas',
      secondLastName: '',
      phone: '6999-0000',
      relationshipTypeId: 2,
    });

    component.onSubmitNewContact();
    const conflictReq = http.expectOne(`${base}/create-contact`);
    conflictReq.flush(
      { error: 'El teléfono ya está asociado a otro contacto del infante' },
      { status: 409, statusText: 'Conflict' },
    );
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    expect(component.createContactStatus()).toBe('error');
    expect(element.querySelector('[data-testid="create-contact-error"]')?.textContent).toContain(
      'teléfono ingresado ya está asociado',
    );
    expect(component.newContactForm.controls.firstName.value).toBe('Pedro');

    // Now test canceling an uncertain state
    component.onSubmitNewContact();
    const uncertainReq = http.expectOne(`${base}/create-contact`);
    uncertainReq.flush({ error: 'Down' }, { status: 502, statusText: 'Bad Gateway' });
    const checkReq = http.expectOne(
      (req) =>
        req.url === `${base}/search-children` && req.params.get('searchId') === VALID_CHILD_ID,
    );
    checkReq.flush(makeChild());
    harness.detectChanges();

    const cancelBtn = element.querySelector(
      '[data-testid="cancel-uncertain-contact-btn"]',
    ) as HTMLIonButtonElement;
    cancelBtn.click();
    harness.detectChanges();

    expect(component.createContactStatus()).toBe('idle');
    expect(element.querySelector('[data-testid="create-contact-uncertain"]')).toBeNull();
    expect(component.newContactForm.controls.firstName.value).toBe('Pedro');
  });

  it('bloquea el ingreso cuando eligibility es inClass, checkedOut o unknown', async () => {
    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );
    flushChildLoad(VALID_CHILD_ID, makeChild({ inClass: true, deliveryContactId: VALID_CONTACT_ID }));
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    expect(element.querySelector('[data-testid="check-in-blocked-banner"]')?.textContent).toContain(
      'ya está en aula hoy',
    );
    expect(
      (element.querySelector('[data-testid="confirm-check-in-btn"]') as HTMLIonButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      (element.querySelector('[data-testid="add-new-contact-btn"]') as HTMLIonButtonElement)
        .disabled,
    ).toBe(true);
    component.onSelectContact(VALID_CONTACT_ID);
    component.onConfirmCheckIn();
    http.expectNone(`${base}/save-attendance`);

    // checkedOut
    await harness.navigateByUrl(`/attendance/check-in/${SECOND_CHILD_ID}`, CheckInStepTwoPage);
    flushChildLoad(
      SECOND_CHILD_ID,
      makeChild({ id: SECOND_CHILD_ID, inClass: false }),
      makeDaily([
        {
          childId: SECOND_CHILD_ID,
          firstName: 'Sofía',
          middleName: null,
          lastName: 'Morales',
          secondLastName: null,
          inClass: false,
          createdAt: '2027-01-02T13:00:00Z',
          checkedOutAt: '2027-01-02T17:00:00Z',
          pickupContactId: VALID_CONTACT_ID,
        },
      ]),
      false,
    );
    harness.detectChanges();

    expect(element.querySelector('[data-testid="check-in-blocked-banner"]')?.textContent).toContain(
      'ya fue retirado hoy',
    );

    // unknown (daily-attendance failed)
    component.onRetry();
    const unknownReqs = expectLoadRequests(SECOND_CHILD_ID);
    unknownReqs.childReq.flush(makeChild({ id: SECOND_CHILD_ID, inClass: false }));
    unknownReqs.dailyReq.flush({ error: 'Down' }, { status: 500, statusText: 'Server Error' });
    harness.detectChanges();

    expect(element.querySelector('[data-testid="check-in-blocked-banner"]')?.textContent).toContain(
      'No se pudo verificar el estado de asistencia de hoy',
    );
    component.onConfirmCheckIn();
    http.expectNone(`${base}/save-attendance`);
  });

  it('muestra error y botón de reintento cuando falla GET /relationship-types y recarga al reintentar', async () => {
    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );
    const { childReq, dailyReq } = expectLoadRequests(VALID_CHILD_ID);
    childReq.flush(makeChild());
    dailyReq.flush(makeDaily());
    const relErrorReq = http.expectOne(`${base}/relationship-types`);
    relErrorReq.flush({ error: 'Error' }, { status: 500, statusText: 'Internal Server Error' });
    harness.detectChanges();

    component.onSelectNewMode();
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    expect(element.textContent).toContain('No se pudieron cargar los parentescos.');
    const retryBtn = element.querySelector(
      '[data-testid="retry-relationships-btn"]',
    ) as HTMLIonButtonElement;
    expect(retryBtn).not.toBeNull();

    retryBtn.click();
    flushRelationshipTypes([]);
    harness.detectChanges();

    expect(component.relationshipTypesStatus()).toBe('ready');
    expect(element.textContent).toContain('No hay parentescos disponibles en este momento.');
    expect(
      (element.querySelector('[data-testid="submit-new-contact-btn"]') as HTMLIonButtonElement)
        .disabled,
    ).toBe(true);

    const retryEmptyBtn = element.querySelector(
      '[data-testid="retry-relationships-btn"]',
    ) as HTMLIonButtonElement;
    retryEmptyBtn.click();
    flushRelationshipTypes(DEFAULT_RELATIONSHIP_TYPES);
    harness.detectChanges();

    expect(component.relationshipTypesStatus()).toBe('ready');
    expect(element.querySelector('ion-select')).not.toBeNull();
    expect(element.querySelectorAll('ion-select-option')).toHaveLength(3);
  });

  it('conserva la selección cuando PUT /save-attendance falla y reinicia estado al cambiar de childId', async () => {
    const component = await harness.navigateByUrl(
      `/attendance/check-in/${VALID_CHILD_ID}`,
      CheckInStepTwoPage,
    );
    flushChildLoad(VALID_CHILD_ID, makeChild());
    harness.detectChanges();

    component.onSelectContact(VALID_CONTACT_ID);
    component.onConfirmCheckIn();

    const failSaveReq = http.expectOne(`${base}/save-attendance`);
    failSaveReq.error(new ProgressEvent('error'));
    harness.detectChanges();

    const element = harness.routeNativeElement as HTMLElement;
    expect(component.checkInStatus()).toBe('offline');
    expect(component.selectedContactId()).toBe(VALID_CONTACT_ID);
    expect(element.querySelector('[data-testid="check-in-error-banner"]')?.textContent).toContain(
      'Sin conexión',
    );

    // Navigating to a different child resets checkInStatus, createContactStatus, selection and form mode
    await harness.navigateByUrl(`/attendance/check-in/${SECOND_CHILD_ID}`, CheckInStepTwoPage);
    flushChildLoad(
      SECOND_CHILD_ID,
      makeChild({ id: SECOND_CHILD_ID, firstName: 'Mateo', contacts: [] }),
      makeDaily(),
      false,
    );
    harness.detectChanges();

    expect(component.checkInStatus()).toBe('idle');
    expect(component.createContactStatus()).toBe('idle');
    expect(component.selectedContactId()).toBeNull();
    expect(component.mode()).toBe('existing');
    expect(element.querySelector('[data-testid="check-in-error-banner"]')).toBeNull();
  });
});
