import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { ChildSearchItem, ChildSearchResult } from '@shared/models/child-search';
import { API_BASE_URL } from '../config/api-base-url';

const MIN_SEARCH_CODE_POINTS = 3;
const MIN_LIMIT = 1;
const MAX_LIMIT = 10;
const MAX_OFFSET = 2_147_483_647;

function hasMinimumSearchLength(search: string): boolean {
  const normalizedSearch = search.trim().normalize('NFD').replace(/\p{M}/gu, '');
  return Array.from(normalizedSearch).length >= MIN_SEARCH_CODE_POINTS;
}

@Injectable({ providedIn: 'root' })
export class ChildSearchApiService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL).replace(/\/+$/, '');

  search(search: string, limit: number, offset = 0): Observable<ChildSearchResult> {
    if (!hasMinimumSearchLength(search)) {
      return throwError(
        () => new RangeError('La búsqueda debe contener al menos 3 caracteres sin contar tildes.'),
      );
    }

    if (!Number.isInteger(limit) || limit < MIN_LIMIT || limit > MAX_LIMIT) {
      return throwError(() => new RangeError('El límite de resultados debe ser un entero entre 1 y 10.'));
    }

    if (!Number.isInteger(offset) || offset < 0 || offset > MAX_OFFSET) {
      return throwError(
        () => new RangeError('El desplazamiento debe ser un entero entre 0 y 2147483647.'),
      );
    }

    const params = new HttpParams().set('search', search).set('limit', limit).set('offset', offset);
    return this.http.get<ChildSearchResult>(`${this.base}/search-children`, { params });
  }

  searchById(searchId: string): Observable<ChildSearchItem> {
    const params = new HttpParams().set('searchId', searchId);
    return this.http.get<ChildSearchItem>(`${this.base}/search-children`, { params });
  }
}
