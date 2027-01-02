import { DOCUMENT } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { Router, provideRouter } from '@angular/router';
import { API_BASE_URL } from '@core/config/api-base-url';
import { apiInterceptor } from '@core/http/api.interceptor';
import { provideIonicAngular } from '@ionic/angular/provide';
import { DailyAttendance } from '@shared/models/attendance';
import { ChildSearchItem, ChildSearchResult } from '@shared/models/child-search';
import {
  AttendanceFacade,
  ChildSearchEntry,
  getPanamaTodayIsoDate,
} from '../../data/attendance.facade';
import {
  ATTENDANCE_CODE_PATTERN,
  MIN_SEARCH_LENGTH,
  attendanceCodeValidator,
  minNormalizedSearchLengthValidator,
  normalizeSearchTerm,
} from '../../data/check-in-validators';
import { CheckInStepOnePage } from './check-in-step-one';

describe('check-in-validators', () => {
  describe('constants', () => {
    it('exports the expected search minimum length and attendance code pattern', () => {
      expect(MIN_SEARCH_LENGTH).toBe(3);
      expect(ATTENDANCE_CODE_PATTERN).toEqual(/^[A-Za-z0-9]{1,8}$/);
    });
  });

  describe('normalizeSearchTerm', () => {
    it.each([
      ['', ''],
      ['   ', ''],
      ['  Ana  ', 'Ana'],
      ['Sofía', 'Sofia'],
      ['José', 'Jose'],
      ['áé', 'ae'],
      ['á\u0301e\u0301', 'ae'],
      ['a\u0301b\u0301c\u0301', 'abc'],
    ])('normalizes %j to %j', (input, expected) => {
      expect(normalizeSearchTerm(input)).toBe(expected);
    });
  });

  describe('minNormalizedSearchLengthValidator', () => {
    it.each([
      ['', 0],
      ['   ', 0],
      ['So', 2],
      ['  So  ', 2],
      ['áé', 2],
      ['á\u0301e\u0301', 2],
    ])('rejects %j with actualLength %i', (value, actualLength) => {
      const control = new FormControl(value, minNormalizedSearchLengthValidator());

      expect(control.valid).toBe(false);
      expect(control.errors).toEqual({
        minNormalizedSearchLength: { requiredLength: MIN_SEARCH_LENGTH, actualLength },
      });
    });

    it.each(['Sof', 'Sofía', 'José', '  Ana  ', 'a\u0301b\u0301c\u0301'])('accepts %j', (value) => {
      const control = new FormControl(value, minNormalizedSearchLengthValidator());

      expect(control.valid).toBe(true);
      expect(control.errors).toBeNull();
    });

    it.each([null, undefined])('treats %p as empty and rejects it', (value) => {
      const control = new FormControl<string | null | undefined>(
        value,
        minNormalizedSearchLengthValidator(),
      );

      expect(control.valid).toBe(false);
      expect(control.errors).toEqual({
        minNormalizedSearchLength: { requiredLength: MIN_SEARCH_LENGTH, actualLength: 0 },
      });
    });

    it('supports a custom minimum normalized length', () => {
      const control = new FormControl('  áéí  ', minNormalizedSearchLengthValidator(4));

      expect(control.valid).toBe(false);
      expect(control.errors).toEqual({
        minNormalizedSearchLength: { requiredLength: 4, actualLength: 3 },
      });

      control.setValue('  áéíó  ');
      expect(control.valid).toBe(true);
      expect(control.errors).toBeNull();
    });

    it('counts Unicode code points accurately after removing combining marks', () => {
      const control = new FormControl('😀😀', minNormalizedSearchLengthValidator(3));

      expect(control.valid).toBe(false);
      expect(control.errors).toEqual({
        minNormalizedSearchLength: { requiredLength: 3, actualLength: 2 },
      });
    });
  });

  describe('attendanceCodeValidator', () => {
    it.each(['A', 'a12', 'Ab12Cd34', '12345678', 'ABCDEFGH'])('accepts valid code %j', (value) => {
      const control = new FormControl(value, attendanceCodeValidator);

      expect(control.valid).toBe(true);
      expect(control.errors).toBeNull();
    });

    it.each(['', '   ', 'A12 ', 'A-12', 'Á12', '123456789'])('rejects invalid code %j', (value) => {
      const control = new FormControl(value, attendanceCodeValidator);

      expect(control.valid).toBe(false);
      expect(control.errors).toEqual({ attendanceCode: true });
    });

    it.each([null, undefined])('rejects %p as invalid code', (value) => {
      const control = new FormControl<string | null | undefined>(value, attendanceCodeValidator);

      expect(control.valid).toBe(false);
      expect(control.errors).toEqual({ attendanceCode: true });
    });
  });
});

describe('CheckInStepOnePage', () => {
  let base: string;
  let http: HttpTestingController;
  let router: Router;
  let facade: AttendanceFacade;

  function makeChild(overrides: Partial<ChildSearchItem> = {}): ChildSearchItem {
    return {
      id: '00000000-0000-0000-0000-000000000101',
      firstName: 'Sofía',
      middleName: 'Valentina',
      lastName: 'Morales',
      secondLastName: 'Mendoza',
      age: 3,
      inClass: false,
      deliveryContactId: null,
      contacts: [
        {
          id: '00000000-0000-0000-0000-000000000201',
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

  function expectSearchRequests(search: string, offset = 0, limit = 10) {
    const searchReq = http.expectOne(
      (req) =>
        req.url === `${base}/search-children` &&
        req.params.get('search') === search &&
        req.params.get('limit') === String(limit) &&
        req.params.get('offset') === String(offset),
    );
    const dailyReq = http.expectOne(
      (req) =>
        req.url === `${base}/daily-attendance` &&
        req.params.get('date') === getPanamaTodayIsoDate(),
    );
    return { searchReq, dailyReq };
  }

  function flushSearch(
    search: string,
    result: ChildSearchResult,
    daily: DailyAttendance = makeDaily(),
  ): void {
    const { searchReq, dailyReq } = expectSearchRequests(search);
    expect(searchReq.request.method).toBe('GET');
    expect(dailyReq.request.method).toBe('GET');
    searchReq.flush(result);
    dailyReq.flush(daily);
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CheckInStepOnePage],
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
    facade = TestBed.inject(AttendanceFacade);
    facade.clearSearch();
  });

  afterEach(() => {
    facade.clearSearch();
    http.verify();
  });

  function createFixture() {
    const fixture = TestBed.createComponent(CheckInStepOnePage);
    fixture.detectChanges();
    return fixture;
  }

  it('realiza búsqueda válida con tildes, consulta /search-children y /daily-attendance y muestra los datos', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;

    const pendingChild = makeChild({
      id: '00000000-0000-0000-0000-000000000101',
      firstName: 'Sofía',
      middleName: 'Valentina',
      lastName: 'Morales',
      secondLastName: 'Mendoza',
      age: 2,
      inClass: false,
    });
    const inClassChild = makeChild({
      id: '00000000-0000-0000-0000-000000000102',
      firstName: 'Sofía',
      middleName: null,
      lastName: 'Gómez',
      secondLastName: null,
      age: 1,
      inClass: true,
      deliveryContactId: '00000000-0000-0000-0000-000000000201',
    });
    const checkedOutChild = makeChild({
      id: '00000000-0000-0000-0000-000000000103',
      firstName: 'Sofía',
      middleName: null,
      lastName: 'Pérez',
      secondLastName: null,
      age: 4,
      inClass: false,
      contacts: [],
    });

    component.searchForm.controls.search.setValue('Sofía');
    component.onSearch();
    fixture.detectChanges();

    expect(component.searchStatus()).toBe('loading');
    expect(element.querySelector('app-request-state')).not.toBeNull();

    flushSearch(
      'Sofía',
      {
        data: [pendingChild, inClassChild, checkedOutChild],
        total: 3,
        limit: 10,
        offset: 0,
        hasMore: false,
      },
      makeDaily([
        {
          childId: '00000000-0000-0000-0000-000000000103',
          firstName: 'Sofía',
          middleName: null,
          lastName: 'Pérez',
          secondLastName: null,
          inClass: false,
          createdAt: '2027-01-02T13:00:00Z',
          checkedOutAt: '2027-01-02T17:00:00Z',
          pickupContactId: '00000000-0000-0000-0000-000000000201',
        },
      ]),
    );
    fixture.detectChanges();

    expect(component.searchStatus()).toBe('ready');
    expect(component.searchResults()).toHaveLength(3);
    expect(element.textContent).toContain('Sofía Valentina Morales Mendoza');
    expect(element.textContent).toContain('2 años');
    expect(element.textContent).toContain('Carla Mendoza');
    expect(element.textContent).toContain('6000-1111');
    expect(element.textContent).toContain('Pendiente');
    expect(element.textContent).toContain('En aula');
    expect(element.textContent).toContain('Retirado');
  });

  it('bloquea la llamada HTTP y marca touched cuando la búsqueda tiene menos de 3 caracteres normalizados', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;

    for (const term of ['', '   ', 'So', 'áé']) {
      component.searchForm.controls.search.setValue(term);
      component.searchForm.controls.search.markAsUntouched();

      component.onSearch();
      fixture.detectChanges();

      expect(component.searchForm.controls.search.touched).toBe(true);
      expect(component.searchForm.controls.search.invalid).toBe(true);
      expect(element.querySelector('#check-in-search-error')).not.toBeNull();
      http.expectNone(`${base}/search-children`);
      http.expectNone(`${base}/daily-attendance`);
    }
  });

  it('onLoadMore solicita la siguiente página con offset 10 y agrega resultados', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;

    const firstPage = Array.from({ length: 10 }, (_, index) =>
      makeChild({
        id: `child-${index + 1}`,
        firstName: 'Sofía',
        lastName: `Apellido${index + 1}`,
      }),
    );
    const secondPage = [
      makeChild({
        id: 'child-11',
        firstName: 'Sofía',
        lastName: 'Undécima',
      }),
    ];

    component.searchForm.controls.search.setValue('Sofía');
    component.onSearch();
    flushSearch('Sofía', {
      data: firstPage,
      total: 11,
      limit: 10,
      offset: 0,
      hasMore: true,
    });
    fixture.detectChanges();

    expect(component.hasMore()).toBe(true);
    expect(component.searchResults()).toHaveLength(10);

    component.onLoadMore();
    fixture.detectChanges();

    const loadMoreReq = http.expectOne(
      (req) =>
        req.url === `${base}/search-children` &&
        req.params.get('search') === 'Sofía' &&
        req.params.get('limit') === '10' &&
        req.params.get('offset') === '10',
    );
    expect(loadMoreReq.request.method).toBe('GET');
    loadMoreReq.flush({
      data: secondPage,
      total: 11,
      limit: 10,
      offset: 10,
      hasMore: false,
    });
    fixture.detectChanges();

    expect(component.searchResults()).toHaveLength(11);
    expect(component.hasMore()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Sofía Valentina Undécima Mendoza');
  });

  it('onSelectChild navega solo si eligibility es pending y bloquea inClass, checkedOut y unknown', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    const buildEntry = (id: string, eligibility: ChildSearchEntry['eligibility']): ChildSearchEntry => {
      const child = makeChild({ id, inClass: eligibility === 'inClass' });
      return {
        child,
        inClass: child.inClass,
        deliveryContactId: child.deliveryContactId,
        contacts: child.contacts,
        eligibility,
      };
    };

    component.onSelectChild(buildEntry('child-in-class', 'inClass'));
    component.onSelectChild(buildEntry('child-checked-out', 'checkedOut'));
    component.onSelectChild(buildEntry('child-unknown', 'unknown'));
    expect(navigateSpy).not.toHaveBeenCalled();

    component.onSelectChild(buildEntry('child-pending', 'pending'));
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledWith(['/attendance/check-in', 'child-pending']);
  });

  it('navega a /children/register con onGoToRegister y a /attendance con onBack', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const navigateByUrlSpy = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    component.onGoToRegister();
    expect(navigateByUrlSpy).toHaveBeenCalledWith('/children/register');

    component.onBack();
    expect(navigateByUrlSpy).toHaveBeenCalledWith('/attendance');
    expect(navigateByUrlSpy).toHaveBeenCalledTimes(2);
  });

  it('ionViewWillEnter refresca una búsqueda previa y no hace peticiones si searchQuery está vacío', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;

    component.ionViewWillEnter();
    http.expectNone(`${base}/search-children`);
    http.expectNone(`${base}/daily-attendance`);

    component.searchForm.controls.search.setValue('Sofía');
    component.onSearch();
    flushSearch('Sofía', {
      data: [makeChild({ id: 'child-1', inClass: false })],
      total: 1,
      limit: 10,
      offset: 0,
      hasMore: false,
    });
    fixture.detectChanges();

    expect(component.searchResults()[0].eligibility).toBe('pending');

    component.ionViewWillEnter();
    flushSearch('Sofía', {
      data: [makeChild({ id: 'child-1', inClass: true })],
      total: 1,
      limit: 10,
      offset: 0,
      hasMore: false,
    });
    fixture.detectChanges();

    expect(component.searchResults()[0].eligibility).toBe('inClass');
    expect(fixture.nativeElement.textContent).toContain('En aula');
  });

  it('muestra aviso y bloquea selección cuando falla /daily-attendance', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    component.searchForm.controls.search.setValue('Sofía');
    component.onSearch();

    const { searchReq, dailyReq } = expectSearchRequests('Sofía');
    searchReq.flush({
      data: [makeChild({ id: 'child-unknown', inClass: false })],
      total: 1,
      limit: 10,
      offset: 0,
      hasMore: false,
    });
    dailyReq.flush({ error: 'Service error' }, { status: 500, statusText: 'Internal Server Error' });
    fixture.detectChanges();

    expect(component.dailyLoadFailed()).toBe(true);
    expect(component.searchResults()[0].eligibility).toBe('unknown');
    expect(fixture.nativeElement.textContent).toContain('No se pudo verificar la asistencia de hoy');
    expect(fixture.nativeElement.textContent).toContain('Estado desconocido');

    component.onSelectChild(component.searchResults()[0]);
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('muestra estado empty y permite ir a dar de alta; error y offline permiten reintentar', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const navigateByUrlSpy = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    component.searchForm.controls.search.setValue('Sofía');
    component.onSearch();
    flushSearch('Sofía', { data: [], total: 0, limit: 10, offset: 0, hasMore: false });
    fixture.detectChanges();

    expect(component.searchStatus()).toBe('empty');
    expect(fixture.nativeElement.textContent).toContain('No hay resultados para mostrar.');
    const registerButton = Array.from(
      fixture.nativeElement.querySelectorAll('ion-button') as NodeListOf<HTMLElement>,
    ).find((button) => button.textContent?.includes('Registrar nuevo infante'));
    expect(registerButton).toBeDefined();
    expect(fixture.nativeElement.textContent).toContain('No se encontraron infantes para «Sofía».');
    registerButton?.click();
    expect(navigateByUrlSpy).toHaveBeenCalledWith('/children/register');

    component.onSearch();
    const errorReq = expectSearchRequests('Sofía');
    errorReq.dailyReq.flush(makeDaily());
    errorReq.searchReq.flush(
      { error: 'Server error' },
      { status: 500, statusText: 'Internal Server Error' },
    );
    fixture.detectChanges();

    expect(component.searchStatus()).toBe('error');
    expect(fixture.nativeElement.textContent).toContain('No se pudo buscar niños');

    component.onSearch();
    const offlineReq = expectSearchRequests('Sofía');
    offlineReq.searchReq.error(new ProgressEvent('error'));
    expect(offlineReq.dailyReq.cancelled).toBe(true);
    fixture.detectChanges();

    expect(component.searchStatus()).toBe('offline');
    expect(fixture.nativeElement.textContent).toContain('Sin conexión');

    component.onSearch();
    flushSearch('Sofía', {
      data: [makeChild({ id: 'child-retry' })],
      total: 1,
      limit: 10,
      offset: 0,
      hasMore: false,
    });
    fixture.detectChanges();

    expect(component.searchStatus()).toBe('ready');
    expect(component.searchResults()).toHaveLength(1);
  });

  it('muestra encabezado alineado con Stitch y tarjeta Buscar infante con distintivo Ya inscrito', () => {
    const fixture = createFixture();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.gv')?.textContent?.trim()).toBe('GV');
    expect(element.querySelector('img')).toBeNull();
    expect(element.querySelector('h1')?.textContent?.trim()).toBe('Generación de Valientes');
    expect(element.textContent).toContain('Registro de asistencia · Paso 1 de 2');
    expect(element.querySelector('h2')?.textContent?.trim()).toBe('Buscar infante');
    expect(element.textContent).toContain('Ya inscrito');
    expect(
      element.querySelector('ion-button[aria-label="Volver al Control de Puerta"]'),
    ).not.toBeNull();
  });

  it('muestra banner positivo y tarjeta destacada en coincidencia única pendiente', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;

    component.searchForm.controls.search.setValue('Sofía');
    component.onSearch();
    flushSearch('Sofía', {
      data: [makeChild({ id: 'child-unique', inClass: false })],
      total: 1,
      limit: 10,
      offset: 0,
      hasMore: false,
    });
    fixture.detectChanges();

    expect(component.isHighConfidenceMatch()).toBe(true);
    expect(component.isDisambiguationNeeded()).toBe(false);
    const successBanner = element.querySelector('.banner.ok');
    expect(successBanner).not.toBeNull();
    expect(successBanner?.textContent).toContain('Coincidencia encontrada');
    expect(element.querySelector('.banner.warn[role="alert"]')).toBeNull();
    expect(element.querySelector('.rcard.hi')).not.toBeNull();
    expect(element.querySelector('.rcard')?.textContent).toContain('Carla Mendoza (Madre)');
    expect(element.querySelector('.rcard')?.textContent).toContain('6000-1111');
  });

  it('no muestra banner de coincidencia única si el único resultado no está pendiente', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;

    component.searchForm.controls.search.setValue('Sofía');
    component.onSearch();
    flushSearch('Sofía', {
      data: [makeChild({ id: 'child-in-class-only', inClass: true })],
      total: 1,
      limit: 10,
      offset: 0,
      hasMore: false,
    });
    fixture.detectChanges();

    expect(component.isHighConfidenceMatch()).toBe(false);
    expect(component.isDisambiguationNeeded()).toBe(false);
    expect(element.querySelector('.banner.ok')).toBeNull();
    expect(element.querySelector('.rcard.hi')).toBeNull();
    expect(element.textContent).toContain('Ya ingresó hoy');
  });

  it('muestra banner de desambiguación role=alert y motivos de bloqueo en múltiples coincidencias', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;

    const pendingWithPhone = makeChild({
      id: 'child-pending',
      firstName: 'Sofía',
      lastName: 'Morales',
      inClass: false,
    });
    const inClassWithoutPhone = makeChild({
      id: 'child-in-class',
      firstName: 'Sofía',
      middleName: null,
      lastName: 'Díaz',
      secondLastName: null,
      inClass: true,
      contacts: [
        {
          id: '00000000-0000-0000-0000-000000000202',
          firstName: 'Patricia',
          middleName: null,
          lastName: 'Díaz',
          secondLastName: null,
          phone: null,
          relationship: { id: 1, name: 'madre' },
        },
      ],
    });
    const checkedOutChild = makeChild({
      id: 'child-checked-out',
      firstName: 'Sofía',
      middleName: null,
      lastName: 'Pérez',
      secondLastName: null,
      inClass: false,
      contacts: [],
    });

    component.searchForm.controls.search.setValue('Sofía');
    component.onSearch();
    flushSearch(
      'Sofía',
      {
        data: [pendingWithPhone, inClassWithoutPhone, checkedOutChild],
        total: 3,
        limit: 10,
        offset: 0,
        hasMore: false,
      },
      makeDaily([
        {
          childId: 'child-checked-out',
          firstName: 'Sofía',
          middleName: null,
          lastName: 'Pérez',
          secondLastName: null,
          inClass: false,
          createdAt: '2027-01-02T13:00:00Z',
          checkedOutAt: '2027-01-02T17:00:00Z',
          pickupContactId: '00000000-0000-0000-0000-000000000201',
        },
      ]),
    );
    fixture.detectChanges();

    expect(component.isHighConfidenceMatch()).toBe(false);
    expect(component.isDisambiguationNeeded()).toBe(true);
    const alertBanner = element.querySelector('.banner.warn[role="alert"]');
    expect(alertBanner).not.toBeNull();
    expect(alertBanner?.textContent).toContain(
      '3 infantes coinciden con «Sofía». Verifica los apellidos, la edad o el responsable antes de elegir.',
    );

    const pendingCard = element.querySelector('[data-child-id="child-pending"]');
    expect(pendingCard?.textContent).toContain('Carla Mendoza (Madre)');
    expect(pendingCard?.textContent).toContain('Teléfono');
    expect(pendingCard?.textContent).toContain('6000-1111');
    expect(pendingCard?.querySelector('.blocked')).toBeNull();
    const pendingBtn = pendingCard?.querySelector('ion-button') as
      | (HTMLElement & { disabled?: boolean })
      | null;
    expect(pendingBtn?.disabled).toBe(false);

    const inClassCard = element.querySelector('[data-child-id="child-in-class"]');
    expect(inClassCard?.textContent).toContain('Patricia Díaz (Madre)');
    expect(inClassCard?.textContent).not.toContain('Teléfono');
    expect(inClassCard?.querySelector('.blocked')?.textContent?.trim()).toBe('Ya ingresó hoy');
    const inClassBtn = inClassCard?.querySelector('ion-button') as
      | (HTMLElement & { disabled?: boolean })
      | null;
    expect(inClassBtn?.getAttribute('aria-describedby')).toBe('blocked-reason-child-in-class');
    expect(inClassBtn?.disabled).toBe(true);

    const checkedOutCard = element.querySelector('[data-child-id="child-checked-out"]');
    expect(checkedOutCard?.querySelector('.blocked')?.textContent?.trim()).toBe(
      'Ya fue retirado hoy',
    );
    const checkedOutBtn = checkedOutCard?.querySelector('ion-button') as
      | (HTMLElement & { disabled?: boolean })
      | null;
    expect(checkedOutBtn?.getAttribute('aria-describedby')).toBe(
      'blocked-reason-child-checked-out',
    );
    expect(checkedOutBtn?.disabled).toBe(true);
  });

  it('muestra botón Cargar más en DOM solo cuando hasMore es true y motivo de bloqueo en estado unknown', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;

    component.searchForm.controls.search.setValue('Sofía');
    component.onSearch();
    const { searchReq, dailyReq } = expectSearchRequests('Sofía');
    searchReq.flush({
      data: [makeChild({ id: 'child-unknown-dom', inClass: false })],
      total: 2,
      limit: 1,
      offset: 0,
      hasMore: true,
    });
    dailyReq.flush({ error: 'down' }, { status: 500, statusText: 'Internal Server Error' });
    fixture.detectChanges();

    const unknownCard = element.querySelector('[data-child-id="child-unknown-dom"]');
    expect(unknownCard?.querySelector('.blocked')?.textContent?.trim()).toBe(
      'No se pudo verificar el estado de hoy',
    );
    expect(element.querySelector('.banner.ok')).toBeNull();
    const loadMoreBtn = Array.from(element.querySelectorAll('ion-button')).find((btn) =>
      btn.textContent?.includes('Cargar más'),
    );
    expect(loadMoreBtn).toBeDefined();
    loadMoreBtn?.click();

    const nextReq = http.expectOne(
      (req) =>
        req.url === `${base}/search-children` &&
        req.params.get('search') === 'Sofía' &&
        req.params.get('limit') === '10' &&
        req.params.get('offset') === '1',
    );
    nextReq.flush({
      data: [makeChild({ id: 'child-2', firstName: 'Sofía', lastName: 'Lara' })],
      total: 2,
      limit: 10,
      offset: 1,
      hasMore: false,
    });
    fixture.detectChanges();

    const loadMoreAfter = Array.from(element.querySelectorAll('ion-button')).find((btn) =>
      btn.textContent?.includes('Cargar más'),
    );
    expect(loadMoreAfter).toBeUndefined();
  });
});
