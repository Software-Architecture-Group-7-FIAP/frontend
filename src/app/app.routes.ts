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
    path: 'fila',
    canActivate: [requireSession],
    loadComponent: () => import('./features/workshop/workshop-page').then((m) => m.WorkshopPage),
  },
  {
    path: '',
    canActivateChild: [requireSession],
    loadComponent: () => import('./features/shell/shell').then((m) => m.Shell),
    children: [
      {
        path: 'patio',
        loadComponent: () => import('./features/yard/yard-page').then((m) => m.YardPage),
      },
      {
        path: 'ordens',
        loadComponent: () =>
          import('./features/service-orders/service-orders-page').then((m) => m.ServiceOrdersPage),
      },
      {
        path: 'ordens/nova',
        loadComponent: () =>
          import('./features/service-orders/new-order-page').then((m) => m.NewOrderPage),
      },
      {
        path: 'ordens/:id',
        loadComponent: () =>
          import('./features/service-orders/order-page').then((m) => m.OrderPage),
      },
      {
        path: 'ordens/:id/orcamento',
        loadComponent: () =>
          import('./features/service-orders/new-budget-page').then((m) => m.NewBudgetPage),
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
        path: 'servicos',
        loadComponent: () => import('./features/catalog/catalog-page').then((m) => m.CatalogPage),
      },
      {
        path: 'estoque',
        loadComponent: () =>
          import('./features/products/products-page').then((m) => m.ProductsPage),
      },
      { path: '', pathMatch: 'full', redirectTo: 'patio' },
    ],
  },
  { path: '**', redirectTo: 'patio' },
];
