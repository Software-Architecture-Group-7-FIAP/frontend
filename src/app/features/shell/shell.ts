import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { Session } from '../../core/session';
import { Plate } from '../../shared/plate';

const GROUPS = [
  [
    { path: '/patio', label: 'Pátio' },
    { path: '/fila', label: 'Fila da oficina' },
  ],
  [
    { path: '/ordens', label: 'Ordens de serviço' },
    { path: '/orcamentos', label: 'Orçamentos' },
  ],
  [
    { path: '/clientes', label: 'Clientes' },
    { path: '/servicos', label: 'Serviços' },
    { path: '/estoque', label: 'Estoque' },
  ],
] as const;

/** Menu fixo à esquerda; no celular, atrás do botão "Menu". */
@Component({
  selector: 'app-shell',
  imports: [Plate, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  private readonly router = inject(Router);

  protected readonly session = inject(Session);
  protected readonly groups = GROUPS;
  protected readonly isOpen = signal(false);

  protected logout(): void {
    this.session.end();
    void this.router.navigate(['/login']);
  }
}
