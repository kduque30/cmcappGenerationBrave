import { HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  CreateChildWithContact,
  CreateChildWithContactResponse,
  CreateContactForChild,
  CreateContactResponse,
} from '@shared/models/child-creation';
import { SessionService } from '../auth/session.service';
import { API_BASE_URL } from '../config/api-base-url';
import { apiInterceptor } from './api.interceptor';
import { ChildCreationApiService } from './child-creation-api.service';

describe('ChildCreationApiService', () => {
  const base = 'https://api.test/functions/v1';
  const createChildUrl = `${base}/create-child-with-contact`;
  const createContactUrl = `${base}/create-contact`;
  const accessToken = 'synthetic-access-token';
  const expectedAuthHeader = `Bearer ${accessToken}`;

  const childId = '00000000-0000-0000-0000-000000000101';
  const contactId = '00000000-0000-0000-0000-000000000201';
  const secondContactId = '00000000-0000-0000-0000-000000000202';

  const childBody: CreateChildWithContact = {
    childFirstName: 'José',
    childMiddleName: 'Ángel',
    childLastName: 'Muñoz',
    childSecondLastName: 'Pérez',
    childBirthDate: '2020-01-01',
    contacts: [
      {
        firstName: 'María',
        middleName: 'Elena',
        lastName: 'Peña',
        secondLastName: 'López',
        phone: '987654321',
        relationshipTypeId: 1,
      },
      {
        firstName: 'Juan',
        middleName: null,
        lastName: 'Muñoz',
        secondLastName: null,
        phone: null,
        relationshipTypeId: 2,
      },
    ],
  };

  const contactBody: CreateContactForChild = {
    childId,
    firstName: 'María',
    middleName: 'Elena',
    lastName: 'Peña',
    secondLastName: 'López',
    phone: '123456789',
    relationshipTypeId: 1,
  };

  let api: ChildCreationApiService;
  let sessions: SessionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: `${base}/` },
      ],
    });
    api = TestBed.inject(ChildCreationApiService);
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

  describe('POST /create-child-with-contact', () => {
    it('sends Bearer token, normalizes base URL, posts body and emits response on 200', () => {
      const response: CreateChildWithContactResponse = {
        child_id: childId,
        contact_ids: [contactId, secondContactId],
      };
      const next = jest.fn();

      api.createChildWithContact(childBody).subscribe(next);

      const req = http.expectOne(createChildUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.headers.get('Authorization')).toBe(expectedAuthHeader);
      expect(req.request.body).toEqual(childBody);
      expect(next).not.toHaveBeenCalled();

      req.flush(response);

      expect(next).toHaveBeenCalledTimes(1);
      expect(next).toHaveBeenCalledWith(response);
      expect(sessions.isAuthenticated()).toBe(true);
    });

    it.each([
      [400, 'Bad Request', 'La solicitud contiene contactos duplicados'],
      [403, 'Forbidden', 'No tienes permisos para ejecutar la RPC'],
      [409, 'Conflict', 'El infante ya existe'],
      [429, 'Too Many Requests', 'Demasiados intentos'],
      [502, 'Bad Gateway', 'Servicio no disponible'],
    ])(
      'propagates HTTP %s without emitting success or clearing session',
      (status, statusText, message) => {
        const next = jest.fn();
        const error = jest.fn();

        api.createChildWithContact(childBody).subscribe({ next, error });

        const req = http.expectOne(createChildUrl);
        expect(req.request.method).toBe('POST');
        expect(req.request.headers.get('Authorization')).toBe(expectedAuthHeader);

        req.flush({ error: message }, { status, statusText });

        expect(next).not.toHaveBeenCalled();
        expect(error).toHaveBeenCalledTimes(1);
        const err = error.mock.calls[0][0] as HttpErrorResponse;
        expect(err).toBeInstanceOf(HttpErrorResponse);
        expect(err.status).toBe(status);
        expect(err.error).toEqual({ error: message });
        expect(sessions.isAuthenticated()).toBe(true);
      },
    );

    it('clears the session and propagates HTTP 401 without emitting success', () => {
      const next = jest.fn();
      const error = jest.fn();

      api.createChildWithContact(childBody).subscribe({ next, error });

      const req = http.expectOne(createChildUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.headers.get('Authorization')).toBe(expectedAuthHeader);

      req.flush({ error: 'Token inválido o expirado' }, { status: 401, statusText: 'Unauthorized' });

      expect(next).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledTimes(1);
      expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 401 }));
      expect(sessions.isAuthenticated()).toBe(false);
      expect(sessions.session()).toBeNull();
    });
  });

  describe('POST /create-contact', () => {
    it('sends Bearer token, normalizes base URL, posts body and emits response on 200', () => {
      const response: CreateContactResponse = { contact_id: contactId };
      const next = jest.fn();

      api.createContact(contactBody).subscribe(next);

      const req = http.expectOne(createContactUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.headers.get('Authorization')).toBe(expectedAuthHeader);
      expect(req.request.body).toEqual(contactBody);
      expect(next).not.toHaveBeenCalled();

      req.flush(response);

      expect(next).toHaveBeenCalledTimes(1);
      expect(next).toHaveBeenCalledWith(response);
      expect(sessions.isAuthenticated()).toBe(true);
    });

    it.each([
      [400, 'Bad Request', 'childId debe ser un UUID válido'],
      [403, 'Forbidden', 'El usuario no tiene permisos para registrar'],
      [409, 'Conflict', 'El teléfono ya está asociado a otro contacto del infante'],
      [429, 'Too Many Requests', 'Demasiados intentos'],
      [502, 'Bad Gateway', 'Servicio no disponible'],
    ])(
      'propagates HTTP %s without emitting success or clearing session',
      (status, statusText, message) => {
        const next = jest.fn();
        const error = jest.fn();

        api.createContact(contactBody).subscribe({ next, error });

        const req = http.expectOne(createContactUrl);
        expect(req.request.method).toBe('POST');
        expect(req.request.headers.get('Authorization')).toBe(expectedAuthHeader);

        req.flush({ error: message }, { status, statusText });

        expect(next).not.toHaveBeenCalled();
        expect(error).toHaveBeenCalledTimes(1);
        const err = error.mock.calls[0][0] as HttpErrorResponse;
        expect(err).toBeInstanceOf(HttpErrorResponse);
        expect(err.status).toBe(status);
        expect(err.error).toEqual({ error: message });
        expect(sessions.isAuthenticated()).toBe(true);
      },
    );

    it('clears the session and propagates HTTP 401 without emitting success', () => {
      const next = jest.fn();
      const error = jest.fn();

      api.createContact(contactBody).subscribe({ next, error });

      const req = http.expectOne(createContactUrl);
      expect(req.request.method).toBe('POST');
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
