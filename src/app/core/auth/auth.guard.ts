import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionService } from './session.service';

export const authGuard: CanActivateFn = () => {
  const isAuthenticated = inject(SessionService).isAuthenticated();
  return isAuthenticated || inject(Router).createUrlTree(['/login']);
};
