import { provideHttpClient, withFetch } from '@angular/common/http';
import {
  ApplicationConfig,
  EnvironmentProviders,
  Provider,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { RouteReuseStrategy, provideRouter } from '@angular/router';
import { IonicRouteStrategy } from '@ionic/angular/ionic-route-strategy';
import { provideIonicAngular } from '@ionic/angular/provide';
import { routes } from './app.routes';

export const sharedAppProviders: Array<Provider | EnvironmentProviders> = [
  provideBrowserGlobalErrorListeners(),
  provideRouter(routes),
  provideHttpClient(withFetch()),
  provideIonicAngular(),
  { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
];

export const androidAppConfig: ApplicationConfig = {
  providers: sharedAppProviders,
};
