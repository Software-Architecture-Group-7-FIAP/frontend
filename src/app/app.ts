import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { NotificationList } from './shared/notification-list';

@Component({
  selector: 'app-root',
  imports: [NotificationList, RouterOutlet],
  template: `
    <router-outlet />
    <app-notification-list />
  `,
})
export class App {}
