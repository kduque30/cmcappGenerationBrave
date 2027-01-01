import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  EnvironmentProviders,
  Provider,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { RouteReuseStrategy, provideRouter } from '@angular/router';
import { IonicRouteStrategy } from '@ionic/angular/ionic-route-strategy';
import { provideIonicAngular } from '@ionic/angular/provide';
import { environment } from '@env/environment';
import { API_BASE_URL } from '@core/config/api-base-url';
import { apiInterceptor } from '@core/http/api.interceptor';
import { routes } from './app.routes';

export const commonAppProviders: Array<Provider | EnvironmentProviders> = [
  provideBrowserGlobalErrorListeners(),
  provideRouter(routes),
  provideHttpClient(withFetch(), withInterceptors([apiInterceptor])),
  provideIonicAngular(),
  { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
  { provide: API_BASE_URL, useValue: environment.apiBaseUrl },
];
