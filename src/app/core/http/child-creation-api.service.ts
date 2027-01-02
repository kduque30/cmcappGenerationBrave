import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CreateChildWithContact,
  CreateChildWithContactResponse,
  CreateContactForChild,
  CreateContactResponse,
} from '@shared/models/child-creation';
import { API_BASE_URL } from '../config/api-base-url';

@Injectable({ providedIn: 'root' })
export class ChildCreationApiService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL).replace(/\/+$/, '');

  createChildWithContact(
    body: CreateChildWithContact,
  ): Observable<CreateChildWithContactResponse> {
    return this.http.post<CreateChildWithContactResponse>(
      `${this.base}/create-child-with-contact`,
      body,
    );
  }

  createContact(body: CreateContactForChild): Observable<CreateContactResponse> {
    return this.http.post<CreateContactResponse>(`${this.base}/create-contact`, body);
  }
}
