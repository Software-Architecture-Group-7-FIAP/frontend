import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { Action } from '../../core/action';
import { Credentials, Session, credentialsSchema } from '../../core/session';
import { Field } from '../../shared/field';
import { Plate } from '../../shared/plate';
import { RecordForm } from '../../shared/record-form';

@Component({
  selector: 'app-login-page',
  imports: [Plate, RecordForm, RouterLink],
  providers: [Action],
  template: `
    <main>
      <div class="brand"><app-plate code="OFICINA" size="min(680px, 80cqw)" /></div>
      <div class="access">
        <h1>Entre para ver o pátio</h1>
        <app-record-form
          [fields]="fields"
          [schema]="schema"
          [submitLabel]="action.isBusy() ? 'Entrando' : 'Entrar'"
          [isBusy]="action.isBusy()"
          (saved)="login($event)"
        />
        <p>Seu carro está na oficina? <a routerLink="/acompanhar">Acompanhe pelo CPF</a></p>
      </div>
    </main>
  `,
  styles: `
    main {
      display: flex;
      flex-wrap: wrap;
      min-height: 100dvh;
    }
    .brand {
      display: flex;
      flex: 3 1 360px;
      align-items: center;
      justify-content: center;
      padding: 48px 0;
      background: var(--green-deep);
      container-type: inline-size;
    }
    .access {
      display: flex;
      flex: 2 1 360px;
      flex-direction: column;
      justify-content: center;
      padding: 48px clamp(20px, 6vw, 88px);
    }
    app-record-form {
      max-width: 380px;
      margin: 28px 0 40px;
      --field-min: 100%;
      --submit-flex: 1;
    }
    a {
      font-weight: 600;
    }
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
    this.action.run(this.session.login(credentials), () => void this.router.navigate(['/patio']));
  }
}
