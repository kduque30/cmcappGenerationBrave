import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // Public routes (e.g. 'login') can opt into RenderMode.Prerender or RenderMode.Server
  // explicitly once defined. Protected routes stay on RenderMode.Client.
  {
    path: '**',
    renderMode: RenderMode.Client,
  },
];
