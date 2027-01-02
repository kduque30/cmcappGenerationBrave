import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { catchError, forkJoin, of } from 'rxjs';
import { AttendanceApiService } from '@core/http/attendance-api.service';
import { ChildCreationApiService } from '@core/http/child-creation-api.service';
import { ChildSearchApiService } from '@core/http/child-search-api.service';
import { RelationshipTypesApiService } from '@core/http/relationship-types-api.service';
import { RelationshipType } from '@shared/models/api';
import { Attendance, DailyAttendance, DailyAttendanceEntry } from '@shared/models/attendance';
import { CreateContactForChild } from '@shared/models/child-creation';
import { ChildSearchContact, ChildSearchItem } from '@shared/models/child-search';
import {
  ATTENDANCE_CODE_PATTERN,
  MIN_SEARCH_LENGTH,
  normalizeSearchTerm,
} from './check-in-validators';

export const SEARCH_PAGE_SIZE = 10;
export const MAX_CHILD_CONTACTS = 10;
export const ATTENDANCE_CODE_LENGTH = 6;
export const MAX_CODE_RETRIES = 5;

const ATTENDANCE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_CODE_GENERATION_ATTEMPTS = 20;

export type CheckInEligibility = 'inClass' | 'checkedOut' | 'pending' | 'unknown';
export type AttendanceSearchStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error' | 'offline';
export type SelectedChildStatus = 'idle' | 'loading' | 'ready' | 'error' | 'offline' | 'notFound';
export type RelationshipTypesStatus = 'idle' | 'loading' | 'ready' | 'error' | 'offline';
export type CheckInStatus = 'idle' | 'submitting' | 'success' | 'error' | 'offline';
export type CreateContactStatus =
  | 'idle'
  | 'submitting'
  | 'checking'
  | 'uncertain'
  | 'success'
  | 'error';

export interface ChildSearchEntry {
  child: ChildSearchItem;
  inClass: boolean;
  deliveryContactId: string | null;
  contacts: ChildSearchContact[];
  eligibility: CheckInEligibility;
}

const PANAMA_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Panama',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const ATTENDANCE_MESSAGES = {
  minSearchLength: 'Escribe al menos 3 caracteres (sin contar tildes) para buscar.',
  offline: 'Sin conexión a internet. Verifica tu conexión e intenta nuevamente.',
  unauthorized: 'Tu sesión ha expirado. Inicia sesión nuevamente.',
  rateLimit: 'Demasiadas solicitudes. Espera unos momentos e intenta nuevamente.',
  searchError: 'No se pudo buscar niños en este momento. Intenta nuevamente.',
  loadMoreError: 'No se pudieron cargar más resultados. Intenta nuevamente.',
  invalidChildId: 'El identificador del infante es obligatorio.',
  childNotFound: 'No se encontró el infante solicitado.',
  childLoadError: 'No se pudo cargar la información del infante. Intenta nuevamente.',
  relationshipTypesError: 'No se pudieron cargar los parentescos.',
  invalidCheckInData: 'Selecciona un infante y una persona que entrega válidos.',
  checkInCodeGenerationError: 'No se pudo generar un código de asistencia válido. Intenta nuevamente.',
  checkInCodeConflictExhausted:
    'No se pudo asignar un código de asistencia único tras varios intentos. Intenta nuevamente.',
  checkInConflict:
    'El infante ya tiene una asistencia registrada hoy. Revisa el estado actualizado.',
  checkInBadRequest:
    'Los datos del ingreso no son válidos. Revisa la información e intenta nuevamente.',
  checkInForbidden: 'No tienes permisos para registrar el ingreso.',
  checkInNotFound: 'No se encontró el infante seleccionado.',
  checkInError: 'No se pudo registrar el ingreso en este momento. Intenta nuevamente.',
  createContactLimitReached: 'El infante ya alcanzó el límite de 10 contactos autorizados.',
  createContactDuplicatePhone:
    'El teléfono ingresado ya está asociado a otro contacto de este infante.',
  createContactAmbiguous:
    'Hay varios contactos existentes con los mismos datos. Verifica la información antes de continuar.',
  createContactConflict:
    'No se pudo asociar el contacto por un conflicto con el infante o el parentesco.',
  createContactBadRequest:
    'Los datos del contacto no son válidos. Revisa la información e intenta nuevamente.',
  createContactForbidden: 'No tienes permisos para registrar contactos.',
  createContactError: 'No se pudo registrar el contacto en este momento. Intenta nuevamente.',
  createContactUncertainCheckOk:
    'No se recibió confirmación del servidor. Revisa los contactos actuales antes de reintentar manualmente.',
  createContactUncertainCheckFailed:
    'No se recibió confirmación del servidor y no se pudo comprobar si el contacto quedó guardado. Revisa más tarde antes de reintentar manualmente.',
} as const;

const CODE_CONFLICT_PATTERN = /\b(codigo|code)\b/;
const DUPLICATE_ATTENDANCE_PATTERN =
  /\b(ya\s+(existe|tiene|hay|registro|se\s+registro)|already\s+(exists|has|checked|recorded|registered)|duplicad\w*|duplicate)\b.*\b(entrada|ingreso|salida|asistencia|check[\s-]?in|check[\s-]?out)\b|\b(entrada|ingreso|salida|check[\s-]?in|check[\s-]?out)\b.*\b(ya\s+(fue\s+|esta\s+)?registrad\w*|duplicad\w*|repetid\w*|already\s+(registered|recorded|exists))\b/;

function normalizeMessage(value: string): string {
  return value.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

/**
 * Generates an alphanumeric attendance code using an alphabet without visually ambiguous characters.
 * Uses `globalThis.crypto.getRandomValues` when available and falls back to `Math.random` for SSR/non-WebCrypto runtimes.
 */
export function generateAttendanceCode(length = ATTENDANCE_CODE_LENGTH): string {
  if (!Number.isInteger(length) || length < 1 || length > 8) {
    throw new Error('La longitud del código de asistencia debe estar entre 1 y 8.');
  }

  const alphabetLength = ATTENDANCE_CODE_ALPHABET.length;
  const cryptoRef = globalThis.crypto;
  let code = '';

  if (typeof cryptoRef?.getRandomValues === 'function') {
    const bytes = new Uint8Array(length);
    cryptoRef.getRandomValues(bytes);
    code = Array.from(bytes, (byte) => ATTENDANCE_CODE_ALPHABET[byte % alphabetLength]).join('');
  } else {
    for (let index = 0; index < length; index++) {
      code += ATTENDANCE_CODE_ALPHABET[Math.floor(Math.random() * alphabetLength)];
    }
  }

  if (!ATTENDANCE_CODE_PATTERN.test(code)) {
    throw new Error('El código de asistencia generado no cumple el formato permitido.');
  }

  return code;
}

/**
 * Distinguishes HTTP 409 caused by an attendance code already in use from a duplicate check-in/check-out.
 * Inspects only `error?.error?.error` normalized without accents.
 */
export function isAttendanceCodeConflict(error: HttpErrorResponse): boolean {
  if (error.status !== 409) {
    return false;
  }

  const body: unknown = error.error;
  if (typeof body !== 'object' || body === null || !('error' in body)) {
    return false;
  }

  const message = (body as { error: unknown }).error;
  if (typeof message !== 'string') {
    return false;
  }

  const normalized = normalizeMessage(message);
  if (!normalized || DUPLICATE_ATTENDANCE_PATTERN.test(normalized)) {
    return false;
  }

  return CODE_CONFLICT_PATTERN.test(normalized);
}

/** Returns the current calendar date in America/Panama formatted as YYYY-MM-DD. */
export function getPanamaTodayIsoDate(now: Date = new Date()): string {
  const parts = PANAMA_DATE_FORMATTER.formatToParts(now);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;

  if (!year || !month || !day) {
    throw new Error('No se pudo calcular la fecha actual en America/Panama.');
  }

  return `${year}-${month}-${day}`;
}

/**
 * Resolves check-in eligibility by combining the search record with today's daily attendance.
 * `inClass = false` alone does not guarantee eligibility because checked-out children also have it.
 */
export function resolveCheckInEligibility(
  item: ChildSearchItem,
  dailyByChildId: ReadonlyMap<string, DailyAttendanceEntry> | null,
): CheckInEligibility {
  if (item.inClass) {
    return 'inClass';
  }
  if (dailyByChildId === null) {
    return 'unknown';
  }
  const entry = dailyByChildId.get(item.id);
  if (entry !== undefined) {
    return entry.inClass ? 'inClass' : 'checkedOut';
  }
  return 'pending';
}

function buildDailyAttendanceMap(
  daily: DailyAttendance | null,
): ReadonlyMap<string, DailyAttendanceEntry> | null {
  if (daily === null) {
    return null;
  }
  const map = new Map<string, DailyAttendanceEntry>();
  for (const entry of daily.data) {
    map.set(entry.childId, entry);
  }
  return map;
}

function toChildSearchEntry(
  item: ChildSearchItem,
  dailyByChildId: ReadonlyMap<string, DailyAttendanceEntry> | null,
): ChildSearchEntry {
  return {
    child: item,
    inClass: item.inClass,
    deliveryContactId: item.deliveryContactId,
    contacts: item.contacts,
    eligibility: resolveCheckInEligibility(item, dailyByChildId),
  };
}

function resolveHttpError(
  error: unknown,
  fallbackMessage: string,
): { status: 'offline' | 'error'; message: string } {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return { status: 'offline', message: ATTENDANCE_MESSAGES.offline };
    }
    if (error.status === 401) {
      return { status: 'error', message: ATTENDANCE_MESSAGES.unauthorized };
    }
    if (error.status === 429) {
      return { status: 'error', message: ATTENDANCE_MESSAGES.rateLimit };
    }
  }
  return { status: 'error', message: fallbackMessage };
}

function resolveCheckInHttpError(error: unknown): { status: 'offline' | 'error'; message: string } {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return { status: 'offline', message: ATTENDANCE_MESSAGES.offline };
    }
    if (error.status === 400) {
      return { status: 'error', message: ATTENDANCE_MESSAGES.checkInBadRequest };
    }
    if (error.status === 401) {
      return { status: 'error', message: ATTENDANCE_MESSAGES.unauthorized };
    }
    if (error.status === 403) {
      return { status: 'error', message: ATTENDANCE_MESSAGES.checkInForbidden };
    }
    if (error.status === 404) {
      return { status: 'error', message: ATTENDANCE_MESSAGES.checkInNotFound };
    }
    if (error.status === 429) {
      return { status: 'error', message: ATTENDANCE_MESSAGES.rateLimit };
    }
  }
  return { status: 'error', message: ATTENDANCE_MESSAGES.checkInError };
}

function extractApiErrorMessage(error: HttpErrorResponse): string | null {
  const body: unknown = error.error;
  if (typeof body !== 'object' || body === null || !('error' in body)) {
    return null;
  }

  const message = (body as { error: unknown }).error;
  return typeof message === 'string' ? message : null;
}

function isUncertainHttpError(error: unknown): error is HttpErrorResponse {
  return error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500);
}

function resolveCreateContactConflictMessage(error: HttpErrorResponse): string {
  const rawMessage = extractApiErrorMessage(error);
  if (rawMessage !== null) {
    const normalized = normalizeMessage(rawMessage);
    if (normalized.includes('telefono')) {
      return ATTENDANCE_MESSAGES.createContactDuplicatePhone;
    }
    if (normalized.includes('10 contactos') || normalized.includes('limite')) {
      return ATTENDANCE_MESSAGES.createContactLimitReached;
    }
    if (normalized.includes('varios contactos') || normalized.includes('ambigu')) {
      return ATTENDANCE_MESSAGES.createContactAmbiguous;
    }
  }
  return ATTENDANCE_MESSAGES.createContactConflict;
}

function resolveCreateContactDefiniteErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 400) {
      return ATTENDANCE_MESSAGES.createContactBadRequest;
    }
    if (error.status === 401) {
      return ATTENDANCE_MESSAGES.unauthorized;
    }
    if (error.status === 403) {
      return ATTENDANCE_MESSAGES.createContactForbidden;
    }
    if (error.status === 409) {
      return resolveCreateContactConflictMessage(error);
    }
    if (error.status === 429) {
      return ATTENDANCE_MESSAGES.rateLimit;
    }
  }
  return ATTENDANCE_MESSAGES.createContactError;
}

@Injectable({ providedIn: 'root' })
export class AttendanceFacade {
  private readonly childSearchApi = inject(ChildSearchApiService);
  private readonly childCreationApi = inject(ChildCreationApiService);
  private readonly attendanceApi = inject(AttendanceApiService);
  private readonly relationshipTypesApi = inject(RelationshipTypesApiService);

  private readonly _searchQuery = signal('');
  private readonly _searchResults = signal<ChildSearchEntry[]>([]);
  private readonly _total = signal(0);
  private readonly _hasMore = signal(false);
  private readonly _searchStatus = signal<AttendanceSearchStatus>('idle');
  private readonly _searchError = signal<string | null>(null);
  private readonly _loadingMore = signal(false);
  private readonly _dailyLoadFailed = signal(false);

  private readonly _selectedChild = signal<ChildSearchItem | null>(null);
  private readonly _selectedChildEligibility = signal<CheckInEligibility>('unknown');
  private readonly _selectedChildStatus = signal<SelectedChildStatus>('idle');
  private readonly _selectedChildError = signal<string | null>(null);

  private readonly _relationshipTypes = signal<RelationshipType[]>([]);
  private readonly _relationshipTypesStatus = signal<RelationshipTypesStatus>('idle');

  private readonly _checkInStatus = signal<CheckInStatus>('idle');
  private readonly _checkInError = signal<string | null>(null);
  private readonly _confirmedAttendance = signal<Attendance | null>(null);

  private readonly _createContactStatus = signal<CreateContactStatus>('idle');
  private readonly _createContactError = signal<string | null>(null);
  private readonly _createdContactId = signal<string | null>(null);
  private readonly _uncertainContactDraft = signal<CreateContactForChild | null>(null);
  private readonly _recoveryContacts = signal<ChildSearchContact[]>([]);
  private readonly _recoveryCheckFailed = signal(false);

  readonly searchQuery = this._searchQuery.asReadonly();
  readonly searchResults = this._searchResults.asReadonly();
  readonly total = this._total.asReadonly();
  readonly hasMore = this._hasMore.asReadonly();
  readonly searchStatus = this._searchStatus.asReadonly();
  readonly searchError = this._searchError.asReadonly();
  readonly loadingMore = this._loadingMore.asReadonly();
  readonly dailyLoadFailed = this._dailyLoadFailed.asReadonly();

  readonly selectedChild = this._selectedChild.asReadonly();
  readonly selectedChildEligibility = this._selectedChildEligibility.asReadonly();
  readonly selectedChildStatus = this._selectedChildStatus.asReadonly();
  readonly selectedChildError = this._selectedChildError.asReadonly();

  readonly relationshipTypes = this._relationshipTypes.asReadonly();
  readonly relationshipTypesStatus = this._relationshipTypesStatus.asReadonly();

  readonly checkInStatus = this._checkInStatus.asReadonly();
  readonly checkInError = this._checkInError.asReadonly();
  readonly confirmedAttendance = this._confirmedAttendance.asReadonly();

  readonly createContactStatus = this._createContactStatus.asReadonly();
  readonly createContactError = this._createContactError.asReadonly();
  readonly createdContactId = this._createdContactId.asReadonly();
  readonly uncertainContactDraft = this._uncertainContactDraft.asReadonly();
  readonly recoveryContacts = this._recoveryContacts.asReadonly();
  readonly recoveryCheckFailed = this._recoveryCheckFailed.asReadonly();

  private searchVersion = 0;
  private activeSearchTerm = '';
  private currentOffset = 0;
  private loadedCount = 0;
  private dailyByChildId: ReadonlyMap<string, DailyAttendanceEntry> | null = null;
  private childLoadVersion = 0;
  private relationshipTypesLoaded = false;
  private relationshipTypesVersion = 0;
  private checkInVersion = 0;
  private createContactVersion = 0;

  searchChildren(rawTerm: string): void {
    const trimmed = rawTerm.trim();
    const requestVersion = ++this.searchVersion;

    this._searchQuery.set(trimmed);
    this._loadingMore.set(false);
    this.activeSearchTerm = '';
    this.currentOffset = 0;
    this.loadedCount = 0;
    this.dailyByChildId = null;
    this._searchResults.set([]);
    this._total.set(0);
    this._hasMore.set(false);
    this._dailyLoadFailed.set(false);

    if (Array.from(normalizeSearchTerm(trimmed)).length < MIN_SEARCH_LENGTH) {
      this._searchStatus.set('error');
      this._searchError.set(ATTENDANCE_MESSAGES.minSearchLength);
      return;
    }

    this.activeSearchTerm = trimmed;
    this._searchError.set(null);
    this._searchStatus.set('loading');

    forkJoin({
      search: this.childSearchApi.search(trimmed, SEARCH_PAGE_SIZE, 0),
      daily: this.attendanceApi
        .getDailyAttendance(getPanamaTodayIsoDate())
        .pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ search, daily }) => {
        if (requestVersion !== this.searchVersion) {
          return;
        }

        const dailyMap = buildDailyAttendanceMap(daily);
        this.dailyByChildId = dailyMap;
        this._dailyLoadFailed.set(daily === null);
        this.currentOffset = search.offset;
        this.loadedCount = search.data.length;
        this._total.set(search.total);
        this._hasMore.set(search.hasMore);

        if (search.data.length === 0) {
          this._searchResults.set([]);
          this._searchStatus.set('empty');
          return;
        }

        this._searchResults.set(search.data.map((item) => toChildSearchEntry(item, dailyMap)));
        this._searchStatus.set('ready');
      },
      error: (error: unknown) => {
        if (requestVersion !== this.searchVersion) {
          return;
        }

        const resolved = resolveHttpError(error, ATTENDANCE_MESSAGES.searchError);
        this.dailyByChildId = null;
        this._searchResults.set([]);
        this._total.set(0);
        this._hasMore.set(false);
        this._dailyLoadFailed.set(false);
        this._searchError.set(resolved.message);
        this._searchStatus.set(resolved.status);
      },
    });
  }

  loadMoreResults(): void {
    if (!this._hasMore() || this._loadingMore() || this._searchStatus() !== 'ready') {
      return;
    }

    const requestVersion = this.searchVersion;
    const nextOffset = this.currentOffset + this.loadedCount;
    const term = this.activeSearchTerm;

    this._loadingMore.set(true);
    this._searchError.set(null);

    this.childSearchApi.search(term, SEARCH_PAGE_SIZE, nextOffset).subscribe({
      next: (search) => {
        if (requestVersion !== this.searchVersion) {
          return;
        }

        this.currentOffset = search.offset;
        this.loadedCount = search.data.length;
        const nextEntries = search.data.map((item) =>
          toChildSearchEntry(item, this.dailyByChildId),
        );
        this._searchResults.update((current) => [...current, ...nextEntries]);
        this._total.set(search.total);
        this._hasMore.set(search.hasMore);
        this._loadingMore.set(false);
      },
      error: (error: unknown) => {
        if (requestVersion !== this.searchVersion) {
          return;
        }

        const resolved = resolveHttpError(error, ATTENDANCE_MESSAGES.loadMoreError);
        this._loadingMore.set(false);
        this._searchError.set(resolved.message);
      },
    });
  }

  loadChildById(childId: string): void {
    const trimmedId = childId.trim();
    const requestVersion = ++this.childLoadVersion;

    this._selectedChild.set(null);
    this._selectedChildEligibility.set('unknown');

    if (!trimmedId) {
      this._selectedChildStatus.set('error');
      this._selectedChildError.set(ATTENDANCE_MESSAGES.invalidChildId);
      return;
    }

    this._selectedChildError.set(null);
    this._selectedChildStatus.set('loading');

    forkJoin({
      child: this.childSearchApi.searchById(trimmedId),
      daily: this.attendanceApi
        .getDailyAttendance(getPanamaTodayIsoDate())
        .pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ child, daily }) => {
        if (requestVersion !== this.childLoadVersion) {
          return;
        }

        const dailyMap = buildDailyAttendanceMap(daily);
        this._dailyLoadFailed.set(daily === null);
        this._selectedChild.set(child);
        this._selectedChildEligibility.set(resolveCheckInEligibility(child, dailyMap));
        this._selectedChildStatus.set('ready');
      },
      error: (error: unknown) => {
        if (requestVersion !== this.childLoadVersion) {
          return;
        }

        if (error instanceof HttpErrorResponse && error.status === 404) {
          this._selectedChildStatus.set('notFound');
          this._selectedChildError.set(ATTENDANCE_MESSAGES.childNotFound);
          return;
        }

        const resolved = resolveHttpError(error, ATTENDANCE_MESSAGES.childLoadError);
        this._selectedChildStatus.set(resolved.status);
        this._selectedChildError.set(resolved.message);
      },
    });
  }

  loadRelationshipTypes(force = false): void {
    if (!force && (this.relationshipTypesLoaded || this._relationshipTypesStatus() === 'loading')) {
      return;
    }

    const requestVersion = ++this.relationshipTypesVersion;
    this._relationshipTypesStatus.set('loading');

    this.relationshipTypesApi.getRelationshipTypes().subscribe({
      next: (response) => {
        if (requestVersion !== this.relationshipTypesVersion) {
          return;
        }

        this.relationshipTypesLoaded = true;
        this._relationshipTypes.set(response.data);
        this._relationshipTypesStatus.set('ready');
      },
      error: (error: unknown) => {
        if (requestVersion !== this.relationshipTypesVersion) {
          return;
        }

        const resolved = resolveHttpError(error, ATTENDANCE_MESSAGES.relationshipTypesError);
        this._relationshipTypesStatus.set(resolved.status);
      },
    });
  }

  clearSearch(): void {
    this.searchVersion++;
    this.activeSearchTerm = '';
    this.currentOffset = 0;
    this.loadedCount = 0;
    this.dailyByChildId = null;
    this._searchQuery.set('');
    this._searchResults.set([]);
    this._total.set(0);
    this._hasMore.set(false);
    this._searchStatus.set('idle');
    this._searchError.set(null);
    this._loadingMore.set(false);
    this._dailyLoadFailed.set(false);
  }

  resetCheckInState(): void {
    this.checkInVersion++;
    this._checkInStatus.set('idle');
    this._checkInError.set(null);
    this._confirmedAttendance.set(null);
  }

  resetCreateContactState(): void {
    this.createContactVersion++;
    this._createContactStatus.set('idle');
    this._createContactError.set(null);
    this._createdContactId.set(null);
    this._uncertainContactDraft.set(null);
    this._recoveryContacts.set([]);
    this._recoveryCheckFailed.set(false);
  }

  createContact(request: CreateContactForChild, onSuccess?: (contactId: string) => void): void {
    const currentStatus = this._createContactStatus();
    if (currentStatus === 'submitting' || currentStatus === 'checking') {
      return;
    }

    const currentSelected = this._selectedChild();
    if (
      currentSelected?.id === request.childId &&
      currentSelected.contacts.length >= MAX_CHILD_CONTACTS
    ) {
      this._createdContactId.set(null);
      this._uncertainContactDraft.set(null);
      this._recoveryContacts.set([]);
      this._recoveryCheckFailed.set(false);
      this._createContactError.set(ATTENDANCE_MESSAGES.createContactLimitReached);
      this._createContactStatus.set('error');
      return;
    }

    const requestVersion = ++this.createContactVersion;
    const draft: CreateContactForChild = { ...request };

    this._createdContactId.set(null);
    this._createContactError.set(null);
    this._uncertainContactDraft.set(null);
    this._recoveryContacts.set([]);
    this._recoveryCheckFailed.set(false);
    this._createContactStatus.set('submitting');

    this.childCreationApi.createContact(draft).subscribe({
      next: (response) => {
        if (requestVersion !== this.createContactVersion) {
          return;
        }

        this._createdContactId.set(response.contact_id);
        this._createContactError.set(null);
        this._uncertainContactDraft.set(null);
        this._recoveryContacts.set([]);
        this._recoveryCheckFailed.set(false);
        this._createContactStatus.set('success');
        this.refreshContactsAfterCreate(draft.childId);
        onSuccess?.(response.contact_id);
      },
      error: (error: unknown) => {
        if (requestVersion !== this.createContactVersion) {
          return;
        }

        if (isUncertainHttpError(error)) {
          this._uncertainContactDraft.set(draft);
          this._recoveryContacts.set([]);
          this._recoveryCheckFailed.set(false);
          this._createContactError.set(null);
          this._createContactStatus.set('checking');
          this.verifyContactsAfterUncertainCreate(draft.childId, requestVersion);
          return;
        }

        this._uncertainContactDraft.set(null);
        this._recoveryContacts.set([]);
        this._recoveryCheckFailed.set(false);
        this._createContactError.set(resolveCreateContactDefiniteErrorMessage(error));
        this._createContactStatus.set('error');
      },
    });
  }

  confirmManualRetryCreateContact(onSuccess?: (contactId: string) => void): void {
    const draft = this._uncertainContactDraft();
    if (this._createContactStatus() !== 'uncertain' || draft === null) {
      return;
    }

    this.createContact(draft, onSuccess);
  }

  dismissUncertainContact(): void {
    this.resetCreateContactState();
  }

  submitCheckIn(
    childId: string,
    deliveryContactId: string,
    codeGenerator: () => string = () => generateAttendanceCode(),
  ): void {
    if (this._checkInStatus() === 'submitting') {
      return;
    }

    const trimmedChildId = childId.trim();
    const trimmedContactId = deliveryContactId.trim();

    if (!trimmedChildId || !trimmedContactId) {
      this._confirmedAttendance.set(null);
      this._checkInError.set(ATTENDANCE_MESSAGES.invalidCheckInData);
      this._checkInStatus.set('error');
      return;
    }

    const requestVersion = ++this.checkInVersion;
    const attemptedCodes = new Set<string>();

    this._confirmedAttendance.set(null);
    this._checkInError.set(null);
    this._checkInStatus.set('submitting');

    this.attemptCheckIn(
      trimmedChildId,
      trimmedContactId,
      codeGenerator,
      attemptedCodes,
      0,
      requestVersion,
    );
  }

  private attemptCheckIn(
    childId: string,
    deliveryContactId: string,
    codeGenerator: () => string,
    attemptedCodes: Set<string>,
    attempt: number,
    requestVersion: number,
  ): void {
    const attendanceCode = this.nextUniqueAttendanceCode(codeGenerator, attemptedCodes);
    if (attendanceCode === null) {
      this._checkInError.set(ATTENDANCE_MESSAGES.checkInCodeGenerationError);
      this._checkInStatus.set('error');
      return;
    }

    this.attendanceApi
      .saveAttendance({
        action: 'checkIn',
        childId,
        attendanceCode,
        deliveryContactId,
      })
      .subscribe({
        next: (attendance) => {
          if (requestVersion !== this.checkInVersion) {
            return;
          }

          this._confirmedAttendance.set(attendance);
          this._checkInError.set(null);
          this._checkInStatus.set('success');
          this.applyCheckInToState(attendance);
        },
        error: (error: unknown) => {
          if (requestVersion !== this.checkInVersion) {
            return;
          }

          if (error instanceof HttpErrorResponse && error.status === 409) {
            if (isAttendanceCodeConflict(error)) {
              if (attempt < MAX_CODE_RETRIES) {
                this.attemptCheckIn(
                  childId,
                  deliveryContactId,
                  codeGenerator,
                  attemptedCodes,
                  attempt + 1,
                  requestVersion,
                );
                return;
              }

              this._checkInError.set(ATTENDANCE_MESSAGES.checkInCodeConflictExhausted);
              this._checkInStatus.set('error');
              return;
            }

            this._checkInError.set(ATTENDANCE_MESSAGES.checkInConflict);
            this._checkInStatus.set('error');
            this.refreshAfterDuplicateCheckIn(childId);
            return;
          }

          const resolved = resolveCheckInHttpError(error);
          this._checkInError.set(resolved.message);
          this._checkInStatus.set(resolved.status);
        },
      });
  }

  private nextUniqueAttendanceCode(
    codeGenerator: () => string,
    attemptedCodes: Set<string>,
  ): string | null {
    for (let generation = 0; generation < MAX_CODE_GENERATION_ATTEMPTS; generation++) {
      let rawCode: string;
      try {
        rawCode = codeGenerator();
      } catch {
        return null;
      }

      const candidate = rawCode.trim();
      if (!ATTENDANCE_CODE_PATTERN.test(candidate)) {
        return null;
      }

      const normalized = candidate.toLowerCase();
      if (!attemptedCodes.has(normalized)) {
        attemptedCodes.add(normalized);
        return candidate;
      }
    }

    return null;
  }

  private applyCheckInToState(attendance: Attendance): void {
    const eligibility: CheckInEligibility = attendance.inClass ? 'inClass' : 'checkedOut';
    const currentSelected = this._selectedChild();

    if (currentSelected?.id === attendance.childId) {
      this._selectedChild.set({
        ...currentSelected,
        inClass: attendance.inClass,
        deliveryContactId: attendance.deliveryContactId,
      });
      this._selectedChildEligibility.set(eligibility);
    }

    this._searchResults.update((entries) =>
      entries.map((entry) =>
        entry.child.id === attendance.childId
          ? {
              ...entry,
              child: {
                ...entry.child,
                inClass: attendance.inClass,
                deliveryContactId: attendance.deliveryContactId,
              },
              inClass: attendance.inClass,
              deliveryContactId: attendance.deliveryContactId,
              eligibility,
            }
          : entry,
      ),
    );
  }

  private refreshContactsAfterCreate(childId: string): void {
    const requestChildVersion = this.childLoadVersion;
    this.childSearchApi
      .searchById(childId)
      .pipe(catchError(() => of(null)))
      .subscribe((item) => {
        if (item === null || requestChildVersion !== this.childLoadVersion) {
          return;
        }

        if (this._selectedChild()?.id === item.id) {
          this._selectedChild.set(item);
        }
      });
  }

  private verifyContactsAfterUncertainCreate(childId: string, requestVersion: number): void {
    this.childSearchApi.searchById(childId).subscribe({
      next: (item) => {
        if (requestVersion !== this.createContactVersion) {
          return;
        }

        if (this._selectedChild()?.id === item.id) {
          this._selectedChild.set(item);
        }
        this._recoveryContacts.set(item.contacts);
        this._recoveryCheckFailed.set(false);
        this._createContactError.set(ATTENDANCE_MESSAGES.createContactUncertainCheckOk);
        this._createContactStatus.set('uncertain');
      },
      error: () => {
        if (requestVersion !== this.createContactVersion) {
          return;
        }

        const currentSelected = this._selectedChild();
        this._recoveryContacts.set(
          currentSelected?.id === childId ? currentSelected.contacts : [],
        );
        this._recoveryCheckFailed.set(true);
        this._createContactError.set(ATTENDANCE_MESSAGES.createContactUncertainCheckFailed);
        this._createContactStatus.set('uncertain');
      },
    });
  }

  private refreshAfterDuplicateCheckIn(childId: string): void {
    if (this._selectedChild()?.id === childId) {
      this.loadChildById(childId);
      return;
    }

    if (this._searchResults().length === 0) {
      return;
    }

    const requestSearchVersion = this.searchVersion;
    this.attendanceApi
      .getDailyAttendance(getPanamaTodayIsoDate())
      .pipe(catchError(() => of(null)))
      .subscribe((daily) => {
        if (requestSearchVersion !== this.searchVersion || daily === null) {
          return;
        }

        const dailyMap = buildDailyAttendanceMap(daily);
        if (dailyMap === null) {
          return;
        }

        this.dailyByChildId = dailyMap;
        this._dailyLoadFailed.set(false);
        this._searchResults.update((entries) =>
          entries.map((entry) => {
            const dailyEntry = dailyMap.get(entry.child.id);
            const inClass = dailyEntry ? dailyEntry.inClass : entry.inClass;
            const updatedChild =
              dailyEntry && dailyEntry.inClass !== entry.child.inClass
                ? { ...entry.child, inClass: dailyEntry.inClass }
                : entry.child;

            return {
              ...entry,
              child: updatedChild,
              inClass,
              eligibility: resolveCheckInEligibility(updatedChild, dailyMap),
            };
          }),
        );
      });
  }
}
