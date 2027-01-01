import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  CreateChildWithContact,
  CreateChildWithContactResponse,
  CreateContactForChild,
  CreateContactResponse,
} from '@shared/models/child-creation';
import { API_BASE_URL } from '../config/api-base-url';

describe('Creation HTTP contract mocks', () => {
  const base = 'https://api.test/functions/v1';
  const childId = '00000000-0000-0000-0000-000000000101';
  const contactId = '00000000-0000-0000-0000-000000000201';
  const childBody: CreateChildWithContact = {
    childFirstName: 'Ana',
    childMiddleName: null,
    childLastName: 'Ejemplo',
    childBirthDate: '2020-01-01',
    contacts: [
      { firstName: 'María', lastName: 'Prueba', phone: '123456789', relationshipTypeId: 1 },
      { firstName: 'Luis', lastName: 'Prueba', phone: null, relationshipTypeId: 2 },
    ],
  };
  const contactBody: CreateContactForChild = {
    childId,
    firstName: 'María',
    lastName: 'Prueba',
    middleName: null,
    phone: '123456789',
    relationshipTypeId: 1,
  };
  let client: HttpClient;
  let http: HttpTestingController;
  let apiBase: string;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: base },
      ],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
    apiBase = TestBed.inject(API_BASE_URL);
  });

  afterEach(() => http.verify());

  it('posts the child and contacts DTO and emits the simulated response after flush', () => {
    const response: CreateChildWithContactResponse = {
      child_id: childId,
      contact_ids: [contactId, '00000000-0000-0000-0000-000000000202'],
    };
    const next = jest.fn();
    client.post<CreateChildWithContactResponse>(`${apiBase}/create-child-with-contact`, childBody)
      .subscribe(next);

    const req = http.expectOne(`${base}/create-child-with-contact`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(childBody);
    expect(next).not.toHaveBeenCalled();
    req.flush(response);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(response);
  });

  it('posts the contact DTO and emits the simulated response after flush', () => {
    const response: CreateContactResponse = { contact_id: contactId };
    const next = jest.fn();
    client.post<CreateContactResponse>(`${apiBase}/create-contact`, contactBody).subscribe(next);

    const req = http.expectOne(`${base}/create-contact`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(contactBody);
    expect(next).not.toHaveBeenCalled();
    req.flush(response);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(response);
  });

  it.each([
    ['create-child-with-contact', childBody],
    ['create-contact', contactBody],
  ])('propagates a simulated 409 for %s without emitting success', (path, body) => {
    const next = jest.fn();
    const error = jest.fn();
    client.post(`${apiBase}/${path}`, body).subscribe({ next, error });

    const req = http.expectOne(`${base}/${path}`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    expect(next).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    req.flush({ error: 'Conflicto' }, { status: 409, statusText: 'Conflict' });
    expect(next).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 409 }));
  });
});
