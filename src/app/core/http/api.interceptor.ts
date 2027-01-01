import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from '../config/api-base-url';
import { SessionService } from '../auth/session.service';

export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  const baseUrl = inject(API_BASE_URL);
  const sessions = inject(SessionService);

  if (!req.url.startsWith(baseUrl)) {
    return next(req);
  }

  const token = sessions.session()?.accessToken;
  const authorized = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(authorized).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        sessions.clear();
      }
      return throwError(() => error);
    }),
  );
};
