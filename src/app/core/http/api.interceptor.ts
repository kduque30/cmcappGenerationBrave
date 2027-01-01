import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from '../config/api-base-url';
import { SessionService } from '../auth/session.service';

export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  const baseUrl = inject(API_BASE_URL);
  const sessions = inject(SessionService);
  const document = inject(DOCUMENT);

  let isApiRequest = false;
  try {
    const base = new URL(baseUrl);
    // Relative requests resolve against the document, not against the API configuration.
    const request = new URL(req.url, document.baseURI);
    const basePath = base.pathname.replace(/\/+$/, '') || '/';
    isApiRequest =
      (base.protocol === 'https:' || base.protocol === 'http:') &&
      request.origin === base.origin &&
      (basePath === '/' ||
        request.pathname === basePath ||
        request.pathname.startsWith(`${basePath}/`));
  } catch {
    // An invalid URL cannot be trusted with credentials.
  }

  if (!isApiRequest) {
    return next(req);
  }

  const session = sessions.getValidSession();
  const token = session?.accessToken;
  const authorized = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(authorized).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        sessions.session() === session
      ) {
        sessions.clear();
      }
      return throwError(() => error);
    }),
  );
};
