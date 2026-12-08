import { Component, inject } from '@angular/core';

import { Notifications } from '../core/notifications';

@Component({
  selector: 'app-notification-list',
  template: `
    <div class="notifications" aria-live="polite">
      @for (item of notifications.items(); track item.id) {
        <div
          class="notification"
          [class]="'notification--' + item.level"
          [attr.role]="item.level === 'error' ? 'alert' : 'status'"
        >
          <p>{{ item.message }}</p>
          <button type="button" aria-label="Fechar aviso" (click)="notifications.dismiss(item.id)">
            Fechar
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .notifications {
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 2;
      display: flex;
      flex-direction: column;
      gap: 8px;
      width: min(400px, calc(100vw - 40px));
    }
    .notification {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 8px 8px 8px 16px;
      border-radius: 6px;
      background: var(--ink);
      color: var(--surface);
    }
    .notification--error {
      background: var(--red);
    }
    p {
      flex: 1;
      overflow-wrap: anywhere;
    }
    button {
      min-height: 44px;
      padding: 0 8px;
      border: 0;
      background: none;
      color: inherit;
      font-weight: 600;
      cursor: pointer;
    }
    button:focus-visible {
      outline-color: var(--yellow);
    }
  `,
})
export class NotificationList {
  protected readonly notifications = inject(Notifications);
}
