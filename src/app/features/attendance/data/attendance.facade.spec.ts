import { HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SessionService } from '@core/auth/session.service';
import { API_BASE_URL } from '@core/config/api-base-url';
import { apiInterceptor } from '@core/http/api.interceptor';
import { AttendanceApiService } from '@core/http/attendance-api.service';
import { ChildSearchApiService } from '@core/http/child-search-api.service';
import {
  Attendance,
  CheckIn,
  DailyAttendance,
  DailyAttendanceEntry,
} from '@shared/models/attendance';
import {
  CreateContactForChild,
  CreateContactResponse,
} from '@shared/models/child-creation';
import { ChildSearchContact, ChildSearchItem, ChildSearchResult } from '@shared/models/child-search';
import { RelationshipTypes } from '@shared/models/api';
import {
  ATTENDANCE_CODE_LENGTH,
  AttendanceFacade,
  MAX_CHILD_CONTACTS,
  MAX_CODE_RETRIES,
  SEARCH_PAGE_SIZE,
  generateAttendanceCode,
  getPanamaTodayIsoDate,
  isAttendanceCodeConflict,
  resolveCheckInEligibility,
} from './attendance.facade';

const ATTENDANCE_CODE_PATTERN = /^[A-Za-z0-9]{1,8}$/;

describe('Attendance HTTP contracts (search-children & save-attendance checkIn)', () => {
  const base = 'https://api.test/functions/v1';
  const searchUrl = `${base}/search-children`;
  const saveAttendanceUrl = `${base}/save-attendance`;
  const accessToken = 'synthetic-access-token';
  const expectedAuthHeader = `Bearer ${accessToken}`;

  const childId = '00000000-0000-0000-0000-000000000101';
  const secondChildId = '00000000-0000-0000-0000-000000000111';
  const contactId = '00000000-0000-0000-0000-000000000201';

  const makeChildItem = (id: string, overrides: Partial<ChildSearchItem> = {}): ChildSearchItem => ({
    id,
    firstName: 'Sofía',
    middleName: 'Valentina',
    lastName: 'Morales',
    secondLastName: 'Mendoza',
    age: 2,
    inClass: false,
    deliveryContactId: null,
    contacts: [
      {
        id: contactId,
        firstName: 'Carla',
        middleName: null,
        lastName: 'Mendoza',
        secondLastName: null,
        phone: '999888777',
        relationship: { id: 1, name: 'madre' },
      },
    ],
    ...overrides,
  });

  let childSearchApi: ChildSearchApiService;
  let attendanceApi: AttendanceApiService;
  let sessions: SessionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: base },
      ],
    });
    childSearchApi = TestBed.inject(ChildSearchApiService);
    attendanceApi = TestBed.inject(AttendanceApiService);
    sessions = TestBed.inject(SessionService);
    http = TestBed.inject(HttpTestingController);

    sessions.start({
      accessToken,
      refreshToken: 'synthetic-refresh-token',
      expiresIn: 3600,
    });
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      sessions.clear();
    }
  });

  describe('GET /search-children', () => {
    it('fetches paginated results with limit <= 10 and requests the next page using offset + data.length', () => {
      const pageLimit = 10;
      const firstPageItems = Array.from({ length: pageLimit }, (_, index) =>
        makeChildItem(`00000000-0000-0000-0000-${String(101 + index).padStart(12, '0')}`),
      );
      const firstPage: ChildSearchResult = {
        data: firstPageItems,
        total: 11,
        limit: pageLimit,
        offset: 0,
        hasMore: true,
      };
      const firstNext = jest.fn();

      childSearchApi.search('Sofía', pageLimit, 0).subscribe(firstNext);

      const firstReq = http.expectOne((request) => request.url === searchUrl);
      expect(firstReq.request.method).toBe('GET');
      expect(firstReq.request.headers.get('Authorization')).toBe(expectedAuthHeader);
      expect(firstReq.request.params.keys().sort()).toEqual(['limit', 'offset', 'search']);
      expect(firstReq.request.params.get('search')).toBe('Sofía');
      expect(Number(firstReq.request.params.get('limit'))).toBeLessThanOrEqual(10);
      expect(firstReq.request.params.get('limit')).toBe('10');
      expect(firstReq.request.params.get('offset')).toBe('0');
      expect(firstNext).not.toHaveBeenCalled();

      firstReq.flush(firstPage);

      expect(firstNext).toHaveBeenCalledTimes(1);
      expect(firstNext).toHaveBeenCalledWith(firstPage);
      expect(firstPage.hasMore).toBe(true);
      firstPage.data.forEach((item) => {
        expect(item).not.toHaveProperty('birthDate');
      });

      const nextOffset = firstPage.offset + firstPage.data.length;
      const secondPage: ChildSearchResult = {
        data: [makeChildItem(secondChildId, { firstName: 'Sofia', lastName: 'Paredes' })],
        total: 11,
        limit: pageLimit,
        offset: nextOffset,
        hasMore: false,
      };
      const secondNext = jest.fn();

      childSearchApi.search('Sofía', pageLimit, nextOffset).subscribe(secondNext);

      const secondReq = http.expectOne((request) => request.url === searchUrl);
      expect(secondReq.request.method).toBe('GET');
      expect(secondReq.request.headers.get('Authorization')).toBe(expectedAuthHeader);
      expect(secondReq.request.params.keys().sort()).toEqual(['limit', 'offset', 'search']);
      expect(secondReq.request.params.get('search')).toBe('Sofía');
      expect(secondReq.request.params.get('limit')).toBe('10');
      expect(secondReq.request.params.get('offset')).toBe('10');
      expect(secondNext).not.toHaveBeenCalled();

      secondReq.flush(secondPage);

      expect(secondNext).toHaveBeenCalledTimes(1);
      expect(secondNext).toHaveBeenCalledWith(secondPage);
      expect(secondPage.hasMore).toBe(false);
    });

    it('fetches a single child directly by searchId UUID without birthDate or pagination params', () => {
      const response = makeChildItem(childId, { inClass: true, deliveryContactId: contactId });
      const next = jest.fn();

      childSearchApi.searchById(childId).subscribe(next);

      const req = http.expectOne((request) => request.url === searchUrl);
      expect(req.request.method).toBe('GET');
      expect(req.request.headers.get('Authorization')).toBe(expectedAuthHeader);
      expect(req.request.params.keys()).toEqual(['searchId']);
      expect(req.request.params.get('searchId')).toBe(childId);
      expect(next).not.toHaveBeenCalled();

      req.flush(response);

      expect(next).toHaveBeenCalledTimes(1);
      expect(next).toHaveBeenCalledWith(response);
      expect(response).not.toHaveProperty('birthDate');
    });

    it.each([
      [400, 'Bad Request', 'Parámetros inválidos'],
      [429, 'Too Many Requests', 'Demasiados intentos'],
      [502, 'Bad Gateway', 'Servicio no disponible'],
    ])('propagates HTTP %s on paginated search without emitting success or clearing session', (status, statusText, message) => {
      const next = jest.fn();
      const error = jest.fn();

      childSearchApi.search('Sofía', 10, 0).subscribe({ next, error });

      const req = http.expectOne((request) => request.url === searchUrl);
      expect(req.request.method).toBe('GET');
      expect(req.request.headers.get('Authorization')).toBe(expectedAuthHeader);

      req.flush({ error: message }, { status, statusText });

      expect(next).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledTimes(1);
      const err = error.mock.calls[0][0] as HttpErrorResponse;
      expect(err).toBeInstanceOf(HttpErrorResponse);
      expect(err.status).toBe(status);
      expect(err.error).toEqual({ error: message });
      expect(sessions.isAuthenticated()).toBe(true);
    });

    it('clears the session and propagates HTTP 401 on search without emitting success', () => {
      const next = jest.fn();
      const error = jest.fn();

      childSearchApi.search('Sofía', 10, 0).subscribe({ next, error });

      const req = http.expectOne((request) => request.url === searchUrl);
      expect(req.request.method).toBe('GET');
      expect(req.request.headers.get('Authorization')).toBe(expectedAuthHeader);

      req.flush({ error: 'Token inválido o expirado' }, { status: 401, statusText: 'Unauthorized' });

      expect(next).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledTimes(1);
      expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 401 }));
      expect(sessions.isAuthenticated()).toBe(false);
      expect(sessions.session()).toBeNull();
    });

    it('propagates HTTP 404 on searchId without emitting success or clearing session', () => {
      const next = jest.fn();
      const error = jest.fn();

      childSearchApi.searchById(childId).subscribe({ next, error });

      const req = http.expectOne((request) => request.url === searchUrl);
      expect(req.request.method).toBe('GET');
      expect(req.request.headers.get('Authorization')).toBe(expectedAuthHeader);
      expect(req.request.params.keys()).toEqual(['searchId']);
      expect(req.request.params.get('searchId')).toBe(childId);

      req.flush({ error: 'Infante no encontrado' }, { status: 404, statusText: 'Not Found' });

      expect(next).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledTimes(1);
      expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 404 }));
      expect(sessions.isAuthenticated()).toBe(true);
    });

    it.each([
      [400, 'Bad Request', 'searchId inválido'],
      [429, 'Too Many Requests', 'Demasiados intentos'],
      [502, 'Bad Gateway', 'Servicio no disponible'],
    ])('propagates HTTP %s on searchId without emitting success or clearing session', (status, statusText, message) => {
      const next = jest.fn();
      const error = jest.fn();

      childSearchApi.searchById(childId).subscribe({ next, error });

      const req = http.expectOne((request) => request.url === searchUrl);
      expect(req.request.method).toBe('GET');
      expect(req.request.headers.get('Authorization')).toBe(expectedAuthHeader);

      req.flush({ error: message }, { status, statusText });

      expect(next).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledTimes(1);
      expect(error).toHaveBeenCalledWith(expect.objectContaining({ status }));
      expect(sessions.isAuthenticated()).toBe(true);
    });

    it('clears the session and propagates HTTP 401 on searchId without emitting success', () => {
      const next = jest.fn();
      const error = jest.fn();

      childSearchApi.searchById(childId).subscribe({ next, error });

      const req = http.expectOne((request) => request.url === searchUrl);
      expect(req.request.method).toBe('GET');
      expect(req.request.headers.get('Authorization')).toBe(expectedAuthHeader);

      req.flush({ error: 'Token inválido o expirado' }, { status: 401, statusText: 'Unauthorized' });

      expect(next).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledTimes(1);
      expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 401 }));
      expect(sessions.isAuthenticated()).toBe(false);
      expect(sessions.session()).toBeNull();
    });
  });

  describe('PUT /save-attendance (checkIn)', () => {
    it.each(['A', 'A12', 'Ab12Cd34'])(
      'sends exact checkIn payload with alphanumeric code "%s" and emits Attendance',
      (attendanceCode) => {
        expect(attendanceCode).toMatch(ATTENDANCE_CODE_PATTERN);
        const body: CheckIn = {
          action: 'checkIn',
          childId,
          attendanceCode,
          deliveryContactId: contactId,
        };
        const response: Attendance = {
          childId,
          classDate: '2026-12-28',
          attendanceCode,
          deliveryContactId: contactId,
          pickupContactId: null,
          inClass: true,
          createdAt: '2026-12-28T13:00:00Z',
          checkedOutAt: null,
        };
        const next = jest.fn();

        attendanceApi.saveAttendance(body).subscribe(next);

        const req = http.expectOne(saveAttendanceUrl);
        expect(req.request.method).toBe('PUT');
        expect(req.request.headers.get('Authorization')).toBe(expectedAuthHeader);
        expect(req.request.body).toEqual(body);
        expect(Object.keys(req.request.body as Record<string, unknown>).sort()).toEqual([
          'action',
          'attendanceCode',
          'childId',
          'deliveryContactId',
        ]);
        expect(next).not.toHaveBeenCalled();

        req.flush(response);

        expect(next).toHaveBeenCalledTimes(1);
        expect(next).toHaveBeenCalledWith(response);
      },
    );

    it.each([
      ['duplicate check-in today', 'El infante ya tiene una entrada registrada hoy'],
      ['attendance code already in use', 'El código de asistencia ya está en uso hoy'],
    ])('propagates HTTP 409 (%s) on checkIn without emitting success or clearing session', (_reason, message) => {
      const body: CheckIn = {
        action: 'checkIn',
        childId,
        attendanceCode: 'A12',
        deliveryContactId: contactId,
      };
      const next = jest.fn();
      const error = jest.fn();

      attendanceApi.saveAttendance(body).subscribe({ next, error });

      const req = http.expectOne(saveAttendanceUrl);
      expect(req.request.method).toBe('PUT');
      expect(req.request.headers.get('Authorization')).toBe(expectedAuthHeader);
      expect(req.request.body).toEqual(body);

      req.flush({ error: message }, { status: 409, statusText: 'Conflict' });

      expect(next).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledTimes(1);
      const err = error.mock.calls[0][0] as HttpErrorResponse;
      expect(err).toBeInstanceOf(HttpErrorResponse);
      expect(err.status).toBe(409);
      expect(err.error).toEqual({ error: message });
      expect(sessions.isAuthenticated()).toBe(true);
    });

    it('clears the session and propagates HTTP 401 on checkIn without emitting success', () => {
      const body: CheckIn = {
        action: 'checkIn',
        childId,
        attendanceCode: 'A12',
        deliveryContactId: contactId,
      };
      const next = jest.fn();
      const error = jest.fn();

      attendanceApi.saveAttendance(body).subscribe({ next, error });

      const req = http.expectOne(saveAttendanceUrl);
      expect(req.request.method).toBe('PUT');
      expect(req.request.headers.get('Authorization')).toBe(expectedAuthHeader);

      req.flush({ error: 'Token inválido o expirado' }, { status: 401, statusText: 'Unauthorized' });

      expect(next).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledTimes(1);
      expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 401 }));
      expect(sessions.isAuthenticated()).toBe(false);
      expect(sessions.session()).toBeNull();
    });
  });
});

describe('AttendanceFacade', () => {
  const base = 'https://api.test/functions/v1';
  const searchUrl = `${base}/search-children`;
  const dailyAttendanceUrl = `${base}/daily-attendance`;
  const relationshipTypesUrl = `${base}/relationship-types`;
  const accessToken = 'synthetic-access-token';
  const expectedAuthHeader = `Bearer ${accessToken}`;

  const contactId = '00000000-0000-0000-0000-000000000201';

  const makeChildItem = (id: string, overrides: Partial<ChildSearchItem> = {}): ChildSearchItem => ({
    id,
    firstName: 'Sofía',
    middleName: 'Valentina',
    lastName: 'Morales',
    secondLastName: 'Mendoza',
    age: 2,
    inClass: false,
    deliveryContactId: null,
    contacts: [
      {
        id: contactId,
        firstName: 'Carla',
        middleName: null,
        lastName: 'Mendoza',
        secondLastName: null,
        phone: '999888777',
        relationship: { id: 1, name: 'madre' },
      },
    ],
    ...overrides,
  });

  const makeDailyEntry = (
    childId: string,
    overrides: Partial<DailyAttendanceEntry> = {},
  ): DailyAttendanceEntry => ({
    childId,
    firstName: 'Sofía',
    middleName: 'Valentina',
    lastName: 'Morales',
    secondLastName: 'Mendoza',
    inClass: false,
    createdAt: '2027-01-01T13:00:00Z',
    checkedOutAt: '2027-01-01T17:00:00Z',
    pickupContactId: contactId,
    ...overrides,
  });

  let facade: AttendanceFacade;
  let sessions: SessionService;
  let http: HttpTestingController;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-01-02T03:30:00Z')); // 2027-01-01 22:30 in America/Panama

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: base },
      ],
    });
    facade = TestBed.inject(AttendanceFacade);
    sessions = TestBed.inject(SessionService);
    http = TestBed.inject(HttpTestingController);

    sessions.start({
      accessToken,
      refreshToken: 'synthetic-refresh-token',
      expiresIn: 3600,
    });
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      sessions.clear();
      jest.useRealTimers();
    }
  });

  it('exports the required paging and contact limits', () => {
    expect(SEARCH_PAGE_SIZE).toBe(10);
    expect(MAX_CHILD_CONTACTS).toBe(10);
  });

  describe('getPanamaTodayIsoDate', () => {
    it('uses America/Panama (UTC-5) across UTC day boundaries', () => {
      expect(getPanamaTodayIsoDate(new Date('2027-01-02T04:59:59Z'))).toBe('2027-01-01');
      expect(getPanamaTodayIsoDate(new Date('2027-01-02T05:00:00Z'))).toBe('2027-01-02');
      expect(getPanamaTodayIsoDate(new Date('2027-01-01T00:30:00Z'))).toBe('2026-12-31');
    });
  });

  describe('resolveCheckInEligibility', () => {
    it('returns inClass when child.inClass is true even if daily attendance map is null', () => {
      const child = makeChildItem('00000000-0000-0000-0000-000000000101', { inClass: true });
      expect(resolveCheckInEligibility(child, null)).toBe('inClass');
    });

    it('returns unknown when child.inClass is false and daily attendance map is null', () => {
      const child = makeChildItem('00000000-0000-0000-0000-000000000101', { inClass: false });
      expect(resolveCheckInEligibility(child, null)).toBe('unknown');
    });

    it('returns inClass when daily entry has inClass true', () => {
      const child = makeChildItem('00000000-0000-0000-0000-000000000101', { inClass: false });
      const map = new Map([[child.id, makeDailyEntry(child.id, { inClass: true, checkedOutAt: null })]]);
      expect(resolveCheckInEligibility(child, map)).toBe('inClass');
    });

    it('returns checkedOut when daily entry has inClass false', () => {
      const child = makeChildItem('00000000-0000-0000-0000-000000000101', { inClass: false });
      const map = new Map([[child.id, makeDailyEntry(child.id, { inClass: false })]]);
      expect(resolveCheckInEligibility(child, map)).toBe('checkedOut');
    });

    it('returns pending when child is absent from daily attendance map', () => {
      const child = makeChildItem('00000000-0000-0000-0000-000000000101', { inClass: false });
      const map = new Map<string, DailyAttendanceEntry>();
      expect(resolveCheckInEligibility(child, map)).toBe('pending');
    });
  });

  describe('searchChildren & loadMoreResults', () => {
    it.each(['', '   ', 'So', '  So  ', 'áé', 'á\u0301e\u0301'])(
      'rejects normalized search term %j shorter than 3 characters without issuing HTTP requests',
      (term) => {
        facade.searchChildren(term);

        expect(facade.searchStatus()).toBe('error');
        expect(facade.searchError()).toContain('3 caracteres');
        expect(facade.searchResults()).toEqual([]);
        expect(facade.total()).toBe(0);
        expect(facade.hasMore()).toBe(false);
        http.expectNone(() => true);
      },
    );

    it('loads page 1 (limit=10, offset=0) in parallel with Panama daily attendance and concatenates page 2 (offset=10)', () => {
      const firstPageItems = Array.from({ length: 10 }, (_, index) =>
        makeChildItem(`00000000-0000-0000-0000-${String(101 + index).padStart(12, '0')}`, {
          inClass: index === 0,
        }),
      );
      const checkedOutId = firstPageItems[1].id;
      const pendingId = firstPageItems[2].id;
      const page2Item = makeChildItem('00000000-0000-0000-0000-000000000111', {
        firstName: 'Sofia',
        lastName: 'Paredes',
      });

      const firstPage: ChildSearchResult = {
        data: firstPageItems,
        total: 11,
        limit: 10,
        offset: 0,
        hasMore: true,
      };
      const daily: DailyAttendance = {
        date: '2027-01-01',
        data: [
          makeDailyEntry(firstPageItems[0].id, { inClass: true, checkedOutAt: null }),
          makeDailyEntry(checkedOutId, { inClass: false }),
          makeDailyEntry(page2Item.id, { inClass: false }),
        ],
      };

      facade.searchChildren('  Sofía  ');

      expect(facade.searchStatus()).toBe('loading');
      expect(facade.searchQuery()).toBe('Sofía');

      const searchReq = http.expectOne((r) => r.url === searchUrl);
      expect(searchReq.request.params.get('search')).toBe('Sofía');
      expect(searchReq.request.params.get('limit')).toBe('10');
      expect(searchReq.request.params.get('offset')).toBe('0');
      expect(searchReq.request.headers.get('Authorization')).toBe(expectedAuthHeader);

      const dailyReq = http.expectOne((r) => r.url === dailyAttendanceUrl);
      expect(dailyReq.request.params.get('date')).toBe('2027-01-01');
      expect(dailyReq.request.headers.get('Authorization')).toBe(expectedAuthHeader);

      searchReq.flush(firstPage);
      dailyReq.flush(daily);

      expect(facade.searchStatus()).toBe('ready');
      expect(facade.dailyLoadFailed()).toBe(false);
      expect(facade.total()).toBe(11);
      expect(facade.hasMore()).toBe(true);
      expect(facade.searchResults()).toHaveLength(10);
      expect(facade.searchResults()[0].eligibility).toBe('inClass');
      expect(facade.searchResults()[0].inClass).toBe(true);
      expect(facade.searchResults()[1].eligibility).toBe('checkedOut');
      expect(facade.searchResults()[1].inClass).toBe(false);
      expect(facade.searchResults()[2].child.id).toBe(pendingId);
      expect(facade.searchResults()[2].eligibility).toBe('pending');

      facade.loadMoreResults();
      expect(facade.loadingMore()).toBe(true);

      // Guard against duplicate in-flight loadMore calls
      facade.loadMoreResults();

      const page2Req = http.expectOne((r) => r.url === searchUrl);
      expect(page2Req.request.params.get('search')).toBe('Sofía');
      expect(page2Req.request.params.get('limit')).toBe('10');
      expect(page2Req.request.params.get('offset')).toBe('10');

      const secondPage: ChildSearchResult = {
        data: [page2Item],
        total: 11,
        limit: 10,
        offset: 10,
        hasMore: false,
      };
      page2Req.flush(secondPage);

      expect(facade.loadingMore()).toBe(false);
      expect(facade.hasMore()).toBe(false);
      expect(facade.total()).toBe(11);
      expect(facade.searchResults()).toHaveLength(11);
      expect(facade.searchResults()[10].child.id).toBe(page2Item.id);
      expect(facade.searchResults()[10].eligibility).toBe('checkedOut');

      // Guard when hasMore is false
      facade.loadMoreResults();
      http.expectNone((r) => r.url === searchUrl);
    });

    it('keeps search results and marks eligibility unknown when /daily-attendance fails', () => {
      const inClassChild = makeChildItem('00000000-0000-0000-0000-000000000101', { inClass: true });
      const maybeCheckedOut = makeChildItem('00000000-0000-0000-0000-000000000102', {
        inClass: false,
      });

      facade.searchChildren('Sofía');

      const searchReq = http.expectOne((r) => r.url === searchUrl);
      const dailyReq = http.expectOne((r) => r.url === dailyAttendanceUrl);

      searchReq.flush({
        data: [inClassChild, maybeCheckedOut],
        total: 2,
        limit: 10,
        offset: 0,
        hasMore: false,
      } satisfies ChildSearchResult);
      dailyReq.flush({ error: 'Servicio no disponible' }, { status: 502, statusText: 'Bad Gateway' });

      expect(facade.searchStatus()).toBe('ready');
      expect(facade.dailyLoadFailed()).toBe(true);
      expect(facade.searchResults()).toHaveLength(2);
      expect(facade.searchResults()[0].eligibility).toBe('inClass');
      expect(facade.searchResults()[1].eligibility).toBe('unknown');
    });

    it('sets searchStatus to empty when no children match', () => {
      facade.searchChildren('Zoe');

      http.expectOne((r) => r.url === searchUrl).flush({
        data: [],
        total: 0,
        limit: 10,
        offset: 0,
        hasMore: false,
      } satisfies ChildSearchResult);
      http.expectOne((r) => r.url === dailyAttendanceUrl).flush({
        date: '2027-01-01',
        data: [],
      } satisfies DailyAttendance);

      expect(facade.searchStatus()).toBe('empty');
      expect(facade.searchResults()).toEqual([]);
      expect(facade.total()).toBe(0);
      expect(facade.hasMore()).toBe(false);
    });

    it('ignores stale responses when a second search is triggered before the first completes', () => {
      const staleChild = makeChildItem('00000000-0000-0000-0000-000000000101', { firstName: 'Ana' });
      const freshChild = makeChildItem('00000000-0000-0000-0000-000000000102', { firstName: 'Bruno' });

      facade.searchChildren('Ana');
      facade.searchChildren('Bruno');

      const searchRequests = http.match((r) => r.url === searchUrl);
      const dailyRequests = http.match((r) => r.url === dailyAttendanceUrl);
      expect(searchRequests).toHaveLength(2);
      expect(dailyRequests).toHaveLength(2);

      // Deliver newer search first
      searchRequests[1].flush({
        data: [freshChild],
        total: 1,
        limit: 10,
        offset: 0,
        hasMore: false,
      } satisfies ChildSearchResult);
      dailyRequests[1].flush({ date: '2027-01-01', data: [] } satisfies DailyAttendance);

      expect(facade.searchQuery()).toBe('Bruno');
      expect(facade.searchResults().map((entry) => entry.child.id)).toEqual([freshChild.id]);

      // Deliver older search afterwards — must be ignored
      searchRequests[0].flush({
        data: [staleChild],
        total: 1,
        limit: 10,
        offset: 0,
        hasMore: true,
      } satisfies ChildSearchResult);
      dailyRequests[0].flush({ error: 'boom' }, { status: 502, statusText: 'Bad Gateway' });

      expect(facade.searchQuery()).toBe('Bruno');
      expect(facade.searchStatus()).toBe('ready');
      expect(facade.dailyLoadFailed()).toBe(false);
      expect(facade.hasMore()).toBe(false);
      expect(facade.searchResults().map((entry) => entry.child.id)).toEqual([freshChild.id]);
    });

    it('sets searchStatus to offline when search fails with status 0', () => {
      facade.searchChildren('Sofía');

      const searchReq = http.expectOne((r) => r.url === searchUrl);
      const dailyReq = http.expectOne((r) => r.url === dailyAttendanceUrl);

      searchReq.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
      if (!dailyReq.cancelled) {
        dailyReq.flush({ date: '2027-01-01', data: [] } satisfies DailyAttendance);
      }

      expect(facade.searchStatus()).toBe('offline');
      expect(facade.searchError()).toContain('conexión');
      expect(facade.searchResults()).toEqual([]);
    });

    it('sets searchStatus to error when search fails with HTTP 502', () => {
      facade.searchChildren('Sofía');

      const searchReq = http.expectOne((r) => r.url === searchUrl);
      const dailyReq = http.expectOne((r) => r.url === dailyAttendanceUrl);

      searchReq.flush({ error: 'Bad Gateway' }, { status: 502, statusText: 'Bad Gateway' });
      if (!dailyReq.cancelled) {
        dailyReq.flush({ date: '2027-01-01', data: [] } satisfies DailyAttendance);
      }

      expect(facade.searchStatus()).toBe('error');
      expect(facade.searchError()).not.toBeNull();
      expect(facade.searchResults()).toEqual([]);
    });

    it('keeps previously loaded results and surfaces error if loadMoreResults fails', () => {
      const firstPageItems = Array.from({ length: 10 }, (_, index) =>
        makeChildItem(`00000000-0000-0000-0000-${String(101 + index).padStart(12, '0')}`),
      );
      facade.searchChildren('Sofía');
      http.expectOne((r) => r.url === searchUrl).flush({
        data: firstPageItems,
        total: 12,
        limit: 10,
        offset: 0,
        hasMore: true,
      } satisfies ChildSearchResult);
      http.expectOne((r) => r.url === dailyAttendanceUrl).flush({
        date: '2027-01-01',
        data: [],
      } satisfies DailyAttendance);

      facade.loadMoreResults();
      http
        .expectOne((r) => r.url === searchUrl)
        .flush({ error: 'Bad Gateway' }, { status: 502, statusText: 'Bad Gateway' });

      expect(facade.loadingMore()).toBe(false);
      expect(facade.searchStatus()).toBe('ready');
      expect(facade.searchResults()).toHaveLength(10);
      expect(facade.searchError()).not.toBeNull();
    });

    it('clears search state and ignores responses arriving after clearSearch', () => {
      facade.searchChildren('Sofía');
      const searchReq = http.expectOne((r) => r.url === searchUrl);
      const dailyReq = http.expectOne((r) => r.url === dailyAttendanceUrl);

      facade.clearSearch();

      expect(facade.searchStatus()).toBe('idle');
      expect(facade.searchQuery()).toBe('');
      expect(facade.searchResults()).toEqual([]);
      expect(facade.searchError()).toBeNull();

      searchReq.flush({
        data: [makeChildItem('00000000-0000-0000-0000-000000000101')],
        total: 1,
        limit: 10,
        offset: 0,
        hasMore: false,
      } satisfies ChildSearchResult);
      dailyReq.flush({ date: '2027-01-01', data: [] } satisfies DailyAttendance);

      expect(facade.searchStatus()).toBe('idle');
      expect(facade.searchResults()).toEqual([]);
    });
  });

  describe('loadChildById', () => {
    it('sets error without HTTP when childId is blank', () => {
      facade.loadChildById('   ');

      expect(facade.selectedChildStatus()).toBe('error');
      expect(facade.selectedChildError()).not.toBeNull();
      expect(facade.selectedChild()).toBeNull();
      http.expectNone(() => true);
    });

    it.each([
      ['pending', false, [] as DailyAttendanceEntry[]],
      [
        'inClass',
        true,
        [makeDailyEntry('00000000-0000-0000-0000-000000000101', { inClass: true, checkedOutAt: null })],
      ],
      ['checkedOut', false, [makeDailyEntry('00000000-0000-0000-0000-000000000101', { inClass: false })]],
    ] as const)(
      'loads child by id and resolves eligibility as %s',
      (expectedEligibility, inClass, dailyEntries) => {
        const id = '00000000-0000-0000-0000-000000000101';
        const child = makeChildItem(id, { inClass });

        facade.loadChildById(id);
        expect(facade.selectedChildStatus()).toBe('loading');

        const childReq = http.expectOne((r) => r.url === searchUrl);
        expect(childReq.request.params.get('searchId')).toBe(id);
        const dailyReq = http.expectOne((r) => r.url === dailyAttendanceUrl);
        expect(dailyReq.request.params.get('date')).toBe('2027-01-01');

        childReq.flush(child);
        dailyReq.flush({ date: '2027-01-01', data: [...dailyEntries] } satisfies DailyAttendance);

        expect(facade.selectedChildStatus()).toBe('ready');
        expect(facade.selectedChild()).toEqual(child);
        expect(facade.selectedChildEligibility()).toBe(expectedEligibility);
        expect(facade.dailyLoadFailed()).toBe(false);
      },
    );

    it('resolves eligibility as unknown when /daily-attendance fails during loadChildById', () => {
      const id = '00000000-0000-0000-0000-000000000101';
      const child = makeChildItem(id, { inClass: false });

      facade.loadChildById(id);

      http.expectOne((r) => r.url === searchUrl).flush(child);
      http
        .expectOne((r) => r.url === dailyAttendanceUrl)
        .flush({ error: 'error' }, { status: 502, statusText: 'Bad Gateway' });

      expect(facade.selectedChildStatus()).toBe('ready');
      expect(facade.selectedChild()).toEqual(child);
      expect(facade.selectedChildEligibility()).toBe('unknown');
      expect(facade.dailyLoadFailed()).toBe(true);
    });

    it('sets selectedChildStatus to notFound on HTTP 404', () => {
      const id = '00000000-0000-0000-0000-000000000999';
      facade.loadChildById(id);

      const childReq = http.expectOne((r) => r.url === searchUrl);
      const dailyReq = http.expectOne((r) => r.url === dailyAttendanceUrl);

      childReq.flush({ error: 'Infante no encontrado' }, { status: 404, statusText: 'Not Found' });
      if (!dailyReq.cancelled) {
        dailyReq.flush({ date: '2027-01-01', data: [] } satisfies DailyAttendance);
      }

      expect(facade.selectedChildStatus()).toBe('notFound');
      expect(facade.selectedChild()).toBeNull();
      expect(facade.selectedChildError()).not.toBeNull();
    });

    it('sets selectedChildStatus to offline on HTTP 0', () => {
      const id = '00000000-0000-0000-0000-000000000101';
      facade.loadChildById(id);

      const childReq = http.expectOne((r) => r.url === searchUrl);
      const dailyReq = http.expectOne((r) => r.url === dailyAttendanceUrl);

      childReq.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
      if (!dailyReq.cancelled) {
        dailyReq.flush({ date: '2027-01-01', data: [] } satisfies DailyAttendance);
      }

      expect(facade.selectedChildStatus()).toBe('offline');
      expect(facade.selectedChildError()).toContain('conexión');
    });
  });

  describe('loadRelationshipTypes', () => {
    it('loads relationship types once and caches them in memory until force=true', () => {
      const firstPayload: RelationshipTypes = {
        data: [
          { id: 1, name: 'madre' },
          { id: 2, name: 'padre' },
        ],
      };

      facade.loadRelationshipTypes();
      expect(facade.relationshipTypesStatus()).toBe('loading');

      // Duplicate call while loading does not issue a second request
      facade.loadRelationshipTypes();

      http.expectOne(relationshipTypesUrl).flush(firstPayload);

      expect(facade.relationshipTypesStatus()).toBe('ready');
      expect(facade.relationshipTypes()).toEqual(firstPayload.data);

      // Cached call does not issue an HTTP request
      facade.loadRelationshipTypes();
      http.expectNone(relationshipTypesUrl);

      // force=true bypasses cache
      const refreshedPayload: RelationshipTypes = {
        data: [...firstPayload.data, { id: 3, name: 'abuelo' }],
      };
      facade.loadRelationshipTypes(true);
      expect(facade.relationshipTypesStatus()).toBe('loading');
      http.expectOne(relationshipTypesUrl).flush(refreshedPayload);

      expect(facade.relationshipTypesStatus()).toBe('ready');
      expect(facade.relationshipTypes()).toEqual(refreshedPayload.data);
    });

    it('sets offline status on HTTP 0 and allows retrying', () => {
      facade.loadRelationshipTypes();
      http
        .expectOne(relationshipTypesUrl)
        .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

      expect(facade.relationshipTypesStatus()).toBe('offline');

      facade.loadRelationshipTypes();
      http.expectOne(relationshipTypesUrl).flush({ data: [{ id: 1, name: 'madre' }] });

      expect(facade.relationshipTypesStatus()).toBe('ready');
      expect(facade.relationshipTypes()).toEqual([{ id: 1, name: 'madre' }]);
    });
  });

  describe('generateAttendanceCode', () => {
    it('exports expected code length and retry limit constants', () => {
      expect(ATTENDANCE_CODE_LENGTH).toBe(6);
      expect(MAX_CODE_RETRIES).toBe(5);
    });

    it('generates a 6-character alphanumeric code without visually ambiguous characters', () => {
      const code = generateAttendanceCode();
      expect(code).toHaveLength(ATTENDANCE_CODE_LENGTH);
      expect(code).toMatch(ATTENDANCE_CODE_PATTERN);
      expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
    });

    it('falls back to Math.random when globalThis.crypto is unavailable (SSR-safe)', () => {
      const cryptoDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
      const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0);

      try {
        Object.defineProperty(globalThis, 'crypto', {
          configurable: true,
          value: undefined,
        });

        const code = generateAttendanceCode();
        expect(code).toBe('AAAAAA');
        expect(code).toMatch(ATTENDANCE_CODE_PATTERN);
        expect(randomSpy).toHaveBeenCalledTimes(ATTENDANCE_CODE_LENGTH);
      } finally {
        randomSpy.mockRestore();
        if (cryptoDescriptor) {
          Object.defineProperty(globalThis, 'crypto', cryptoDescriptor);
        }
      }
    });

    it('supports custom lengths within 1..8 and rejects out-of-range lengths', () => {
      expect(generateAttendanceCode(1)).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{1}$/);
      expect(generateAttendanceCode(8)).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
      expect(() => generateAttendanceCode(0)).toThrow();
      expect(() => generateAttendanceCode(9)).toThrow();
    });
  });

  describe('isAttendanceCodeConflict', () => {
    it.each([
      'El código de asistencia ya está en uso hoy',
      'El codigo ya fue utilizado',
      'El código de ingreso ya está en uso',
      'Attendance code already in use',
      'Duplicate attendance code',
      'Código de asistencia duplicado',
    ])('returns true for HTTP 409 code conflict message: %j', (message) => {
      const error = new HttpErrorResponse({ status: 409, error: { error: message } });
      expect(isAttendanceCodeConflict(error)).toBe(true);
    });

    it.each([
      'El infante ya tiene una entrada registrada hoy',
      'El infante ya tiene un ingreso registrado hoy',
      'La salida ya fue registrada hoy',
      'El infante ya tiene una entrada registrada hoy con el código AB12CD',
      'Duplicate check-in with code AB12CD',
      'Entrada duplicada hoy',
    ])('returns false for HTTP 409 duplicate attendance message: %j', (message) => {
      const error = new HttpErrorResponse({ status: 409, error: { error: message } });
      expect(isAttendanceCodeConflict(error)).toBe(false);
    });

    it('returns false for non-409 status or malformed error body', () => {
      expect(
        isAttendanceCodeConflict(
          new HttpErrorResponse({ status: 400, error: { error: 'Código en uso' } }),
        ),
      ).toBe(false);
      expect(isAttendanceCodeConflict(new HttpErrorResponse({ status: 409, error: null }))).toBe(
        false,
      );
      expect(
        isAttendanceCodeConflict(new HttpErrorResponse({ status: 409, error: 'Código en uso' })),
      ).toBe(false);
      expect(
        isAttendanceCodeConflict(new HttpErrorResponse({ status: 409, error: { message: 'code' } })),
      ).toBe(false);
    });
  });

  describe('submitCheckIn & resetCheckInState', () => {
    const saveAttendanceUrl = `${base}/save-attendance`;
    const childId = '00000000-0000-0000-0000-000000000101';
    const otherChildId = '00000000-0000-0000-0000-000000000102';

    const makeAttendance = (
      attendanceCode: string,
      overrides: Partial<Attendance> = {},
    ): Attendance => ({
      childId,
      classDate: '2027-01-01',
      attendanceCode,
      deliveryContactId: contactId,
      pickupContactId: null,
      inClass: true,
      createdAt: '2027-01-01T13:00:00Z',
      checkedOutAt: null,
      ...overrides,
    });

    const seedSelectedChild = (id = childId) => {
      const child = makeChildItem(id, { inClass: false, deliveryContactId: null });
      facade.loadChildById(id);
      http.expectOne((r) => r.url === searchUrl).flush(child);
      http.expectOne((r) => r.url === dailyAttendanceUrl).flush({
        date: '2027-01-01',
        data: [],
      } satisfies DailyAttendance);
      return child;
    };

    const seedSearchResults = () => {
      const target = makeChildItem(childId, { inClass: false, deliveryContactId: null });
      const other = makeChildItem(otherChildId, {
        firstName: 'Mateo',
        inClass: false,
        deliveryContactId: null,
      });
      facade.searchChildren('Sofía');
      http.expectOne((r) => r.url === searchUrl).flush({
        data: [target, other],
        total: 2,
        limit: 10,
        offset: 0,
        hasMore: false,
      } satisfies ChildSearchResult);
      http.expectOne((r) => r.url === dailyAttendanceUrl).flush({
        date: '2027-01-01',
        data: [],
      } satisfies DailyAttendance);
    };

    it('succeeds on the first attempt and updates confirmedAttendance, selectedChildEligibility, and searchResults', () => {
      seedSelectedChild();
      seedSearchResults();

      expect(facade.selectedChildEligibility()).toBe('pending');
      expect(facade.searchResults()[0].eligibility).toBe('pending');

      facade.submitCheckIn(childId, contactId, () => 'AB23CD');

      expect(facade.checkInStatus()).toBe('submitting');
      expect(facade.checkInError()).toBeNull();
      expect(facade.confirmedAttendance()).toBeNull();

      const req = http.expectOne(saveAttendanceUrl);
      expect(req.request.method).toBe('PUT');
      expect(req.request.headers.get('Authorization')).toBe(expectedAuthHeader);
      expect(req.request.body).toEqual({
        action: 'checkIn',
        childId,
        attendanceCode: 'AB23CD',
        deliveryContactId: contactId,
      });

      const attendance = makeAttendance('AB23CD');
      req.flush(attendance);

      expect(facade.checkInStatus()).toBe('success');
      expect(facade.checkInError()).toBeNull();
      expect(facade.confirmedAttendance()).toEqual(attendance);
      expect(facade.selectedChild()?.inClass).toBe(true);
      expect(facade.selectedChild()?.deliveryContactId).toBe(contactId);
      expect(facade.selectedChildEligibility()).toBe('inClass');
      expect(facade.searchResults()[0].inClass).toBe(true);
      expect(facade.searchResults()[0].deliveryContactId).toBe(contactId);
      expect(facade.searchResults()[0].eligibility).toBe('inClass');
      expect(facade.searchResults()[1].eligibility).toBe('pending');

      facade.resetCheckInState();
      expect(facade.checkInStatus()).toBe('idle');
      expect(facade.checkInError()).toBeNull();
      expect(facade.confirmedAttendance()).toBeNull();
    });

    it('retries automatically on 409 code conflict with a distinct code (case-insensitive) and succeeds', () => {
      const codes = ['AB23CD', 'ab23cd', 'EF45GH'];
      let cursor = 0;

      facade.submitCheckIn(childId, contactId, () => codes[cursor++]);

      const firstReq = http.expectOne(saveAttendanceUrl);
      expect(firstReq.request.body.attendanceCode).toBe('AB23CD');
      firstReq.flush(
        { error: 'El código de asistencia ya está en uso hoy' },
        { status: 409, statusText: 'Conflict' },
      );

      expect(facade.checkInStatus()).toBe('submitting');

      const secondReq = http.expectOne(saveAttendanceUrl);
      expect(secondReq.request.body.attendanceCode).toBe('EF45GH');
      const attendance = makeAttendance('EF45GH');
      secondReq.flush(attendance);

      expect(facade.checkInStatus()).toBe('success');
      expect(facade.confirmedAttendance()).toEqual(attendance);
      expect(cursor).toBe(3);
    });

    it('stops retrying after exhausting MAX_CODE_RETRIES and sets an error message', () => {
      const codes = ['AA22AA', 'BB33BB', 'CC44CC', 'DD55DD', 'EE66EE', 'FF77FF', 'GG88GG'];
      let cursor = 0;

      facade.submitCheckIn(childId, contactId, () => codes[cursor++]);

      for (let attempt = 0; attempt <= MAX_CODE_RETRIES; attempt++) {
        const req = http.expectOne(saveAttendanceUrl);
        expect(req.request.body.attendanceCode).toBe(codes[attempt]);
        req.flush(
          { error: 'El código de asistencia ya está en uso hoy' },
          { status: 409, statusText: 'Conflict' },
        );
      }

      http.expectNone(saveAttendanceUrl);
      expect(facade.checkInStatus()).toBe('error');
      expect(facade.checkInError()).toContain('código');
      expect(facade.confirmedAttendance()).toBeNull();
    });

    it('does not retry on 409 duplicate check-in and refreshes selectedChild when it matches', () => {
      seedSelectedChild();

      facade.submitCheckIn(childId, contactId, () => 'AB23CD');

      const saveReq = http.expectOne(saveAttendanceUrl);
      saveReq.flush(
        { error: 'El infante ya tiene una entrada registrada hoy' },
        { status: 409, statusText: 'Conflict' },
      );

      expect(facade.checkInStatus()).toBe('error');
      expect(facade.checkInError()).toContain('registrada hoy');
      expect(facade.confirmedAttendance()).toBeNull();

      // Should trigger loadChildById refresh and no extra save-attendance request
      http.expectNone(saveAttendanceUrl);
      const refreshChildReq = http.expectOne((r) => r.url === searchUrl);
      expect(refreshChildReq.request.params.get('searchId')).toBe(childId);
      const refreshDailyReq = http.expectOne((r) => r.url === dailyAttendanceUrl);

      const updatedChild = makeChildItem(childId, { inClass: true, deliveryContactId: contactId });
      refreshChildReq.flush(updatedChild);
      refreshDailyReq.flush({
        date: '2027-01-01',
        data: [makeDailyEntry(childId, { inClass: true, checkedOutAt: null })],
      } satisfies DailyAttendance);

      expect(facade.selectedChild()?.inClass).toBe(true);
      expect(facade.selectedChildEligibility()).toBe('inClass');
    });

    it('does not retry on 409 duplicate check-in and silently refreshes daily attendance for searchResults', () => {
      seedSearchResults();

      facade.submitCheckIn(childId, contactId, () => 'AB23CD');

      http.expectOne(saveAttendanceUrl).flush(
        { error: 'El infante ya tiene una entrada registrada hoy' },
        { status: 409, statusText: 'Conflict' },
      );

      expect(facade.checkInStatus()).toBe('error');
      expect(facade.checkInError()).toContain('registrada hoy');
      http.expectNone(saveAttendanceUrl);
      http.expectNone((r) => r.url === searchUrl);

      const dailyReq = http.expectOne((r) => r.url === dailyAttendanceUrl);
      dailyReq.flush({
        date: '2027-01-01',
        data: [makeDailyEntry(childId, { inClass: true, checkedOutAt: null })],
      } satisfies DailyAttendance);

      expect(facade.searchResults()[0].inClass).toBe(true);
      expect(facade.searchResults()[0].eligibility).toBe('inClass');
      expect(facade.searchResults()[1].eligibility).toBe('pending');
    });

    it.each([
      [400, 'Bad Request', 'Solicitud inválida'],
      [403, 'Forbidden', 'Sin permisos'],
      [404, 'Not Found', 'Infante no encontrado'],
      [429, 'Too Many Requests', 'Demasiadas solicitudes'],
      [500, 'Internal Server Error', 'Error interno'],
      [502, 'Bad Gateway', 'Servicio no disponible'],
    ])('maps HTTP %s to a clear Spanish error message without exposing raw details', (status, statusText, rawError) => {
      facade.submitCheckIn(childId, contactId, () => 'AB23CD');

      http.expectOne(saveAttendanceUrl).flush({ error: rawError }, { status, statusText });

      expect(facade.checkInStatus()).toBe('error');
      expect(facade.checkInError()).toBeTruthy();
      expect(facade.checkInError()).not.toBe(rawError);
      expect(facade.confirmedAttendance()).toBeNull();
    });

    it('sets checkInStatus to offline on network error (status 0)', () => {
      facade.submitCheckIn(childId, contactId, () => 'AB23CD');

      http
        .expectOne(saveAttendanceUrl)
        .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

      expect(facade.checkInStatus()).toBe('offline');
      expect(facade.checkInError()).toBe(
        'Sin conexión a internet. Verifica tu conexión e intenta nuevamente.',
      );
      expect(facade.confirmedAttendance()).toBeNull();
    });

    it('blocks duplicate concurrent submissions while checkInStatus is submitting', () => {
      facade.submitCheckIn(childId, contactId, () => 'AB23CD');
      expect(facade.checkInStatus()).toBe('submitting');

      facade.submitCheckIn(childId, contactId, () => 'EF45GH');

      const requests = http.match(saveAttendanceUrl);
      expect(requests).toHaveLength(1);
      expect(requests[0].request.body.attendanceCode).toBe('AB23CD');

      requests[0].flush(makeAttendance('AB23CD'));
      expect(facade.checkInStatus()).toBe('success');
    });

    it('rejects blank childId or deliveryContactId without making an HTTP request', () => {
      facade.submitCheckIn('   ', contactId, () => 'AB23CD');
      expect(facade.checkInStatus()).toBe('error');
      expect(facade.checkInError()).not.toBeNull();
      http.expectNone(saveAttendanceUrl);

      facade.submitCheckIn(childId, '   ', () => 'AB23CD');
      expect(facade.checkInStatus()).toBe('error');
      expect(facade.checkInError()).not.toBeNull();
      http.expectNone(saveAttendanceUrl);
    });
  });

  describe('createContact & uncertain recovery', () => {
    const createContactUrl = `${base}/create-contact`;
    const childId = '00000000-0000-0000-0000-000000000101';
    const newContactId = '00000000-0000-0000-0000-000000000299';

    const contactRequest: CreateContactForChild = {
      childId,
      firstName: 'María',
      middleName: 'Elena',
      lastName: 'Peña',
      secondLastName: 'López',
      phone: '666555444',
      relationshipTypeId: 1,
    };

    const makeContact = (id: string, overrides: Partial<ChildSearchContact> = {}): ChildSearchContact => ({
      id,
      firstName: 'Contacto',
      middleName: null,
      lastName: 'Prueba',
      secondLastName: null,
      phone: '999000111',
      relationship: { id: 1, name: 'madre' },
      ...overrides,
    });

    const seedSelectedChild = (contacts: ChildSearchContact[], id = childId) => {
      const child = makeChildItem(id, { contacts });
      facade.loadChildById(id);
      http.expectOne((r) => r.url === searchUrl).flush(child);
      http.expectOne((r) => r.url === dailyAttendanceUrl).flush({
        date: '2027-01-01',
        data: [],
      } satisfies DailyAttendance);
      return child;
    };

    it('creates a contact on 200, calls onSuccess immediately, and refreshes selectedChild contacts', () => {
      const existingContact = makeContact(contactId, { firstName: 'Carla' });
      const createdContact = makeContact(newContactId, {
        firstName: 'María',
        lastName: 'Peña',
        phone: '666555444',
      });
      seedSelectedChild([existingContact]);

      const onSuccess = jest.fn();
      facade.createContact(contactRequest, onSuccess);

      expect(facade.createContactStatus()).toBe('submitting');
      expect(facade.createContactError()).toBeNull();
      expect(facade.createdContactId()).toBeNull();
      expect(facade.uncertainContactDraft()).toBeNull();
      expect(facade.recoveryContacts()).toEqual([]);
      expect(facade.recoveryCheckFailed()).toBe(false);

      const postReq = http.expectOne(createContactUrl);
      expect(postReq.request.method).toBe('POST');
      expect(postReq.request.headers.get('Authorization')).toBe(expectedAuthHeader);
      expect(postReq.request.body).toEqual(contactRequest);

      postReq.flush({ contact_id: newContactId } satisfies CreateContactResponse);

      // onSuccess runs before the background searchById refresh completes
      expect(onSuccess).toHaveBeenCalledTimes(1);
      expect(onSuccess).toHaveBeenCalledWith(newContactId);
      expect(facade.createContactStatus()).toBe('success');
      expect(facade.createdContactId()).toBe(newContactId);
      expect(facade.uncertainContactDraft()).toBeNull();

      const refreshReq = http.expectOne((r) => r.url === searchUrl);
      expect(refreshReq.request.method).toBe('GET');
      expect(refreshReq.request.params.get('searchId')).toBe(childId);

      refreshReq.flush(
        makeChildItem(childId, { contacts: [existingContact, createdContact] }),
      );

      expect(facade.selectedChild()?.contacts).toEqual([existingContact, createdContact]);
    });

    it('blocks creation locally when the selected child already has 10 contacts', () => {
      const tenContacts = Array.from({ length: MAX_CHILD_CONTACTS }, (_, index) =>
        makeContact(`00000000-0000-0000-0000-${String(201 + index).padStart(12, '0')}`),
      );
      seedSelectedChild(tenContacts);

      const onSuccess = jest.fn();
      facade.createContact(contactRequest, onSuccess);

      http.expectNone(createContactUrl);
      expect(onSuccess).not.toHaveBeenCalled();
      expect(facade.createContactStatus()).toBe('error');
      expect(facade.createContactError()).toBe(
        'El infante ya alcanzó el límite de 10 contactos autorizados.',
      );
      expect(facade.uncertainContactDraft()).toBeNull();
    });

    it('blocks duplicate concurrent submissions while submitting', () => {
      facade.createContact(contactRequest);
      expect(facade.createContactStatus()).toBe('submitting');

      facade.createContact({ ...contactRequest, firstName: 'Otro' });

      const requests = http.match(createContactUrl);
      expect(requests).toHaveLength(1);
      expect(requests[0].request.body).toEqual(contactRequest);

      requests[0].flush({ contact_id: newContactId } satisfies CreateContactResponse);
      http.expectOne((r) => r.url === searchUrl).flush(makeChildItem(childId));
      expect(facade.createContactStatus()).toBe('success');
    });

    it.each([
      [
        'duplicate phone',
        'El teléfono ya está asociado a otro contacto del infante',
        'teléfono',
      ],
      [
        '10-contact limit',
        'El infante ya alcanzó el límite de 10 contactos autorizados',
        '10 contactos',
      ],
      [
        'ambiguous contacts (varios contactos)',
        'Hay varios contactos con los mismos datos',
        'varios contactos',
      ],
      [
        'ambiguous contacts (ambigüedad)',
        'Error de ambigüedad al buscar contacto',
        'varios contactos',
      ],
      [
        'generic conflict',
        'El parentesco no existe',
        'conflicto',
      ],
    ])(
      'maps HTTP 409 (%s) to a friendly error without uncertain state or retry',
      (_label, backendMessage, expectedFragment) => {
        const onSuccess = jest.fn();
        facade.createContact(contactRequest, onSuccess);

        http
          .expectOne(createContactUrl)
          .flush({ error: backendMessage }, { status: 409, statusText: 'Conflict' });

        http.expectNone(createContactUrl);
        http.expectNone((r) => r.url === searchUrl);
        expect(onSuccess).not.toHaveBeenCalled();
        expect(facade.createContactStatus()).toBe('error');
        expect(facade.createContactError()?.toLowerCase()).toContain(expectedFragment);
        expect(facade.uncertainContactDraft()).toBeNull();
        expect(facade.recoveryContacts()).toEqual([]);
        expect(facade.recoveryCheckFailed()).toBe(false);
      },
    );

    it.each([
      [400, 'Bad Request', 'childId debe ser un UUID válido'],
      [401, 'Unauthorized', 'Token inválido'],
      [403, 'Forbidden', 'Sin permisos'],
      [429, 'Too Many Requests', 'Demasiados intentos'],
    ])(
      'maps HTTP %s to a safe Spanish error without uncertain state or retry',
      (status, statusText, rawError) => {
        const onSuccess = jest.fn();
        facade.createContact(contactRequest, onSuccess);

        http.expectOne(createContactUrl).flush({ error: rawError }, { status, statusText });

        http.expectNone(createContactUrl);
        http.expectNone((r) => r.url === searchUrl);
        expect(onSuccess).not.toHaveBeenCalled();
        expect(facade.createContactStatus()).toBe('error');
        expect(facade.createContactError()).toBeTruthy();
        expect(facade.createContactError()).not.toBe(rawError);
        expect(facade.uncertainContactDraft()).toBeNull();
        expect(facade.recoveryCheckFailed()).toBe(false);
      },
    );

    it.each([
      ['network failure (status 0)', 'network'],
      ['server error (status 502)', '502'],
    ] as const)(
      'does not auto-retry on uncertain %s, checks /search-children?searchId, and exposes recoveryContacts',
      (_label, mode) => {
        const initialContact = makeContact(contactId, { firstName: 'Carla' });
        const recoveredContact = makeContact(newContactId, {
          firstName: 'María',
          lastName: 'Peña',
          phone: '666555444',
        });
        seedSelectedChild([initialContact]);

        const onSuccess = jest.fn();
        facade.createContact(contactRequest, onSuccess);

        const postReq = http.expectOne(createContactUrl);
        if (mode === 'network') {
          postReq.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
        } else {
          postReq.flush({ error: 'Bad Gateway' }, { status: 502, statusText: 'Bad Gateway' });
        }

        // Must NOT auto-retry POST /create-contact
        http.expectNone(createContactUrl);
        expect(onSuccess).not.toHaveBeenCalled();
        expect(facade.createContactStatus()).toBe('checking');
        expect(facade.uncertainContactDraft()).toEqual(contactRequest);

        // Blocks duplicate submit while checking
        facade.createContact({ ...contactRequest, firstName: 'Otro' });
        http.expectNone(createContactUrl);

        const checkReq = http.expectOne((r) => r.url === searchUrl);
        expect(checkReq.request.method).toBe('GET');
        expect(checkReq.request.params.get('searchId')).toBe(childId);

        const refreshedChild = makeChildItem(childId, {
          contacts: [initialContact, recoveredContact],
        });
        checkReq.flush(refreshedChild);

        expect(facade.createContactStatus()).toBe('uncertain');
        expect(facade.recoveryCheckFailed()).toBe(false);
        expect(facade.recoveryContacts()).toEqual([initialContact, recoveredContact]);
        expect(facade.selectedChild()?.contacts).toEqual([initialContact, recoveredContact]);
        expect(facade.createContactError()).toContain('Revisa los contactos actuales');
      },
    );

    it('falls back to existing selectedChild contacts and sets recoveryCheckFailed when verification also fails', () => {
      const existingContact = makeContact(contactId, { firstName: 'Carla' });
      seedSelectedChild([existingContact]);

      facade.createContact(contactRequest);

      http
        .expectOne(createContactUrl)
        .flush({ error: 'Internal Server Error' }, { status: 500, statusText: 'Server Error' });

      expect(facade.createContactStatus()).toBe('checking');

      http
        .expectOne((r) => r.url === searchUrl)
        .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

      http.expectNone(createContactUrl);
      expect(facade.createContactStatus()).toBe('uncertain');
      expect(facade.recoveryCheckFailed()).toBe(true);
      expect(facade.recoveryContacts()).toEqual([existingContact]);
      expect(facade.uncertainContactDraft()).toEqual(contactRequest);
      expect(facade.createContactError()).toContain('no se pudo comprobar');
    });

    it('supports explicit manual retry via confirmManualRetryCreateContact and ignores calls outside uncertain state', () => {
      // No-op when idle
      facade.confirmManualRetryCreateContact();
      http.expectNone(createContactUrl);

      seedSelectedChild([makeContact(contactId)]);
      const onSuccess = jest.fn();
      facade.createContact(contactRequest, onSuccess);

      http
        .expectOne(createContactUrl)
        .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

      // No-op while still checking
      facade.confirmManualRetryCreateContact(onSuccess);
      http.expectNone(createContactUrl);

      http
        .expectOne((r) => r.url === searchUrl)
        .flush(makeChildItem(childId, { contacts: [makeContact(contactId)] }));

      expect(facade.createContactStatus()).toBe('uncertain');

      facade.confirmManualRetryCreateContact(onSuccess);

      expect(facade.createContactStatus()).toBe('submitting');
      expect(facade.uncertainContactDraft()).toBeNull();

      const retryReq = http.expectOne(createContactUrl);
      expect(retryReq.request.method).toBe('POST');
      expect(retryReq.request.body).toEqual(contactRequest);

      retryReq.flush({ contact_id: newContactId } satisfies CreateContactResponse);

      expect(facade.createContactStatus()).toBe('success');
      expect(facade.createdContactId()).toBe(newContactId);
      expect(onSuccess).toHaveBeenCalledTimes(1);
      expect(onSuccess).toHaveBeenCalledWith(newContactId);

      http
        .expectOne((r) => r.url === searchUrl)
        .flush(makeChildItem(childId, { contacts: [makeContact(contactId), makeContact(newContactId)] }));
    });

    it('clears uncertain draft and recovery signals on dismissUncertainContact', () => {
      seedSelectedChild([makeContact(contactId)]);
      facade.createContact(contactRequest);

      http
        .expectOne(createContactUrl)
        .flush({ error: 'Bad Gateway' }, { status: 502, statusText: 'Bad Gateway' });
      http
        .expectOne((r) => r.url === searchUrl)
        .flush(makeChildItem(childId, { contacts: [makeContact(contactId)] }));

      expect(facade.createContactStatus()).toBe('uncertain');
      expect(facade.uncertainContactDraft()).toEqual(contactRequest);

      facade.dismissUncertainContact();

      expect(facade.createContactStatus()).toBe('idle');
      expect(facade.createContactError()).toBeNull();
      expect(facade.createdContactId()).toBeNull();
      expect(facade.uncertainContactDraft()).toBeNull();
      expect(facade.recoveryContacts()).toEqual([]);
      expect(facade.recoveryCheckFailed()).toBe(false);
    });

    it('invalidates in-flight create and checking responses when resetCreateContactState is called', () => {
      facade.createContact(contactRequest);
      const postReq = http.expectOne(createContactUrl);

      facade.resetCreateContactState();
      expect(facade.createContactStatus()).toBe('idle');

      postReq.flush({ contact_id: newContactId } satisfies CreateContactResponse);

      http.expectNone((r) => r.url === searchUrl);
      expect(facade.createContactStatus()).toBe('idle');
      expect(facade.createdContactId()).toBeNull();

      // Also invalidate checking phase
      facade.createContact(contactRequest);
      http
        .expectOne(createContactUrl)
        .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
      const checkReq = http.expectOne((r) => r.url === searchUrl);

      facade.resetCreateContactState();
      checkReq.flush(makeChildItem(childId, { contacts: [makeContact(newContactId)] }));

      expect(facade.createContactStatus()).toBe('idle');
      expect(facade.recoveryContacts()).toEqual([]);
      expect(facade.uncertainContactDraft()).toBeNull();
    });
  });
});
