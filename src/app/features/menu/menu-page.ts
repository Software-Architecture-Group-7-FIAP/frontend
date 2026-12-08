import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { Session } from '../../core/session';

@Component({
  selector: 'app-menu-page',
  imports: [RouterLink],
  template: `
    <main class="menu">
      <h1 class="menu-title">Oficina Mecânica</h1>
      <p class="menu-subtitle">Painel da oficina</p>
      <ul>
        @for (item of items; track item.path) {
          <li>
            <a [routerLink]="item.path">{{ item.label }}</a>
          </li>
        }
      </ul>
      <p class="menu-auth">
        Logado como {{ session.current()?.username }}
        <button type="button" (click)="logout()">Sair</button>
      </p>
    </main>
  `,
})
export class MenuPage {
  private readonly router = inject(Router);

  protected readonly session = inject(Session);
  protected readonly items = [
    { path: '/ordens', label: 'Ordens de serviço' },
    { path: '/fila', label: 'Fila da oficina' },
    { path: '/orcamentos', label: 'Orçamentos' },
    { path: '/clientes', label: 'Clientes' },
    { path: '/veiculos', label: 'Veículos' },
    { path: '/servicos', label: 'Serviços' },
    { path: '/produtos', label: 'Produtos e estoque' },
  ] as const;

  protected logout(): void {
    this.session.end();
    void this.router.navigate(['/login']);
  }
}
