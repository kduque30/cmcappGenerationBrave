import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { RelationshipTypes } from '@shared/models/api';
import { API_BASE_URL } from '../config/api-base-url';

@Injectable({ providedIn: 'root' })
export class RelationshipTypesApiService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL).replace(/\/+$/, '');

  getRelationshipTypes(): Observable<RelationshipTypes> {
    return this.http.get<RelationshipTypes>(`${this.base}/relationship-types`);
  }
}
