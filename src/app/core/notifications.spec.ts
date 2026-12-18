import { TestBed } from '@angular/core/testing';

import { Notifications } from './notifications';

describe('Notifications', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('should show a repeated message once and dismiss it by itself', () => {
    const notifications = TestBed.inject(Notifications);
    notifications.error('Falhou');
    notifications.error('Falhou');
    notifications.success('Salvo');
    expect(notifications.items().map(({ message }) => message)).toEqual(['Falhou', 'Salvo']);

    vi.advanceTimersByTime(4_000);
    expect(notifications.items().map(({ message }) => message)).toEqual(['Falhou']);
    vi.advanceTimersByTime(6_000);
    expect(notifications.items()).toEqual([]);
  });
});
