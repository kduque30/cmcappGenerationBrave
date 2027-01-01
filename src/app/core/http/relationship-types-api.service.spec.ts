import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RelationshipTypes } from '@shared/models/api';
import { API_BASE_URL } from '../config/api-base-url';
import { RelationshipTypesApiService } from './relationship-types-api.service';

describe('RelationshipTypesApiService', () => {
  let api: RelationshipTypesApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://api.test/functions/v1/' },
      ],
    });
    api = TestBed.inject(RelationshipTypesApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('gets relationship types and emits the response after flush', () => {
    const response: RelationshipTypes = { data: [{ id: 1, name: 'madre' }] };
    const next = jest.fn();
    api.getRelationshipTypes().subscribe(next);
    const req = http.expectOne('https://api.test/functions/v1/relationship-types');
    expect(req.request.method).toBe('GET');
    expect(next).not.toHaveBeenCalled();
    req.flush(response);
    expect(next).toHaveBeenCalledWith(response);
  });
});
