import { ApplicationConfig } from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import { sharedAppProviders } from './app.config.base';

export const appConfig: ApplicationConfig = {
  providers: [...sharedAppProviders, provideClientHydration()],
};
