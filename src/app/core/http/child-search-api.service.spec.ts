import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ChildSearchItem, ChildSearchResult } from '@shared/models/child-search';
import { API_BASE_URL } from '../config/api-base-url';
import { ChildSearchApiService } from './child-search-api.service';

describe('ChildSearchApiService', () => {
  const url = 'https://api.test/functions/v1/search-children';
  const child: ChildSearchItem = {
    id: '00000000-0000-0000-0000-000000000101',
    firstName: 'Sofía',
    middleName: null,
    lastName: 'Morales',
    secondLastName: null,
    age: 2,
    inClass: false,
    deliveryContactId: null,
    contacts: [],
  };
  let api: ChildSearchApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://api.test/functions/v1' },
      ],
    });
    api = TestBed.inject(ChildSearchApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('requests a page with search, limit and offset only', () => {
    const response: ChildSearchResult = { data: [child], total: 11, limit: 10, offset: 10, hasMore: false };
    const next = jest.fn();
    api.search('Sofía Pérez', 10, 10).subscribe(next);
    const req = http.expectOne((request) => request.url === url);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().sort()).toEqual(['limit', 'offset', 'search']);
    expect(req.request.params.get('search')).toBe('Sofía Pérez');
    expect(req.request.params.get('limit')).toBe('10');
    expect(req.request.params.get('offset')).toBe('10');
    expect(next).not.toHaveBeenCalled();
    req.flush(response);
    expect(next).toHaveBeenCalledWith(response);
  });

  it('defaults the page offset to zero', () => {
    api.search('Sofia', 1).subscribe();
    const req = http.expectOne((request) => request.url === url);
    expect(req.request.params.get('offset')).toBe('0');
    req.flush({ data: [], total: 0, limit: 1, offset: 0, hasMore: false });
  });

  it.each(['áéí', 'a\u0301e\u0301i\u0301', '😀😀😀'])(
    'accepts at least 3 normalized code points in search (%s)',
    (search) => {
      api.search(search, 1).subscribe();
      const req = http.expectOne((request) => request.url === url);
      expect(req.request.params.get('search')).toBe(search);
      req.flush({ data: [], total: 0, limit: 1, offset: 0, hasMore: false });
    },
  );

  it.each(['ab', ' á ', 'a\u0301b'])(
    'rejects search with fewer than 3 code points after trimming and removing marks (%s)',
    (search) => {
      const error = jest.fn();
      api.search(search, 10).subscribe({ error });
      http.expectNone(url);
      expect(error).toHaveBeenCalledWith(expect.any(RangeError));
    },
  );

  it.each([0, 11, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid page limit %s without sending an HTTP request',
    (limit) => {
      const error = jest.fn();
      api.search('Sofia', limit).subscribe({ error });
      http.expectNone(url);
      expect(error).toHaveBeenCalledWith(expect.any(RangeError));
    },
  );

  it.each([-1, 2_147_483_648, 0.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid page offset %s without sending an HTTP request',
    (offset) => {
      const error = jest.fn();
      api.search('Sofia', 10, offset).subscribe({ error });
      http.expectNone(url);
      expect(error).toHaveBeenCalledWith(expect.any(RangeError));
    },
  );

  it('requests an individual child by UUID without pagination or search', () => {
    const next = jest.fn();
    api.searchById(child.id).subscribe(next);
    const req = http.expectOne((request) => request.url === url);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual(['searchId']);
    expect(req.request.params.get('searchId')).toBe(child.id);
    expect(next).not.toHaveBeenCalled();
    req.flush(child);
    expect(next).toHaveBeenCalledWith(child);
  });

  it('propagates a missing UUID as an error', () => {
    const next = jest.fn();
    const error = jest.fn();
    api.searchById(child.id).subscribe({ next, error });
    http.expectOne((request) => request.url === url)
      .flush({ error: 'No encontrado' }, { status: 404, statusText: 'Not Found' });
    expect(next).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 404 }));
  });
});
