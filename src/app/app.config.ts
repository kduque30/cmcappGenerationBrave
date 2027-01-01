import { ApplicationConfig } from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import { commonAppProviders } from './app.config.common';

export const appConfig: ApplicationConfig = {
  providers: [...commonAppProviders, provideClientHydration()],
};
