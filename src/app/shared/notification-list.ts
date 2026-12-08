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
          <p class="notification__message">{{ item.message }}</p>
          <button
            class="notification__close"
            type="button"
            aria-label="Fechar aviso"
            (click)="notifications.dismiss(item.id)"
          >
            &times;
          </button>
        </div>
      }
    </div>
  `,
})
export class NotificationList {
  protected readonly notifications = inject(Notifications);
}
