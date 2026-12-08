import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { Action } from '../../core/action';
import { Credentials, Session, credentialsSchema } from '../../core/session';
import { Field } from '../../shared/field';
import { RecordForm } from '../../shared/record-form';

@Component({
  selector: 'app-login-page',
  imports: [RecordForm, RouterLink],
  providers: [Action],
  template: `
    <main class="card-page">
      <div class="card">
        <h1>Oficina Mecânica</h1>
        <p>Acesse o painel da oficina</p>
        <app-record-form
          [fields]="fields"
          [schema]="schema"
          [submitLabel]="action.isBusy() ? 'Entrando...' : 'Entrar'"
          [isBusy]="action.isBusy()"
          (saved)="login($event)"
        />
        <a class="card-link" routerLink="/acompanhar">Sou cliente: acompanhar minha OS</a>
      </div>
    </main>
  `,
})
export class LoginPage {
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly action = inject(Action);
  protected readonly schema = credentialsSchema;
  protected readonly fields: readonly Field[] = [
    { name: 'username', label: 'Usuário', autocomplete: 'username' },
    { name: 'password', label: 'Senha', type: 'password', autocomplete: 'current-password' },
  ];

  protected login(credentials: Credentials): void {
    this.action.run(this.session.login(credentials), () => void this.router.navigate(['/menu']));
  }
}
