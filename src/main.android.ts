import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { androidAppConfig } from './app/app.config.android';

bootstrapApplication(App, androidAppConfig).catch((err) => console.error(err));
