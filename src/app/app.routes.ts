import { Routes } from '@angular/router';

import { requireSession } from './core/auth';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/login/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'acompanhar',
    loadComponent: () => import('./features/tracking/tracking-page').then((m) => m.TrackingPage),
  },
  {
    path: '',
    canActivateChild: [requireSession],
    children: [
      {
        path: 'menu',
        loadComponent: () => import('./features/menu/menu-page').then((m) => m.MenuPage),
      },
      {
        path: 'ordens',
        loadComponent: () =>
          import('./features/service-orders/service-orders-page').then((m) => m.ServiceOrdersPage),
      },
      {
        path: 'fila',
        loadComponent: () =>
          import('./features/workshop/workshop-page').then((m) => m.WorkshopPage),
      },
      {
        path: 'orcamentos',
        loadComponent: () => import('./features/budgets/budgets-page').then((m) => m.BudgetsPage),
      },
      {
        path: 'clientes',
        loadComponent: () =>
          import('./features/customers/customers-page').then((m) => m.CustomersPage),
      },
      {
        path: 'veiculos',
        loadComponent: () =>
          import('./features/vehicles/vehicles-page').then((m) => m.VehiclesPage),
      },
      {
        path: 'servicos',
        loadComponent: () => import('./features/catalog/catalog-page').then((m) => m.CatalogPage),
      },
      {
        path: 'produtos',
        loadComponent: () =>
          import('./features/products/products-page').then((m) => m.ProductsPage),
      },
      { path: '', pathMatch: 'full', redirectTo: 'menu' },
    ],
  },
  { path: '**', redirectTo: 'menu' },
];
