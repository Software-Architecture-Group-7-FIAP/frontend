import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import * as z from 'zod';

import { routes } from './app.routes';
import { authInterceptor } from './core/auth';

// A CSP proíbe gerar código em tempo de execução, que o Zod usa como otimização.
z.config({ jitless: true });

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
  ],
};
