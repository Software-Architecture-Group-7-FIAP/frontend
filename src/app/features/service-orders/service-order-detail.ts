import { DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, catchError, exhaustMap, filter, forkJoin, timer } from 'rxjs';

import { Action } from '../../core/action';
import { Notifications } from '../../core/notifications';
import { Field, toOptions } from '../../shared/field';
import { RecordForm } from '../../shared/record-form';
import { BudgetRequestForm } from './budget-request';
import { SagaPanel } from './saga-panel';
import {
  BudgetRequest,
  INITIAL_STATUSES,
  MechanicInput,
  OverrideInput,
  PRIORITIES,
  Saga,
  ServiceOrder,
  ServiceOrdersApi,
  isActive,
  mechanicSchema,
  overrideSchema,
  prioritySchema,
} from './service-orders';

const REFRESH_MS = 4_000;

/** A resposta repetida não pode trocar a referência: isso apagaria o que está sendo digitado. */
function isSame(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

@Component({
  selector: 'app-service-order-detail',
  imports: [BudgetRequestForm, DatePipe, RecordForm, SagaPanel],
  providers: [Action],
  templateUrl: './service-order-detail.html',
})
export class ServiceOrderDetail implements OnInit {
  readonly orderId = input.required<number>();
  readonly customer = input('');
  readonly vehicle = input('');
  readonly changed = output<ServiceOrder>();

  private readonly api = inject(ServiceOrdersApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly notifications = inject(Notifications);

  protected readonly action = inject(Action);
  protected readonly order = signal<ServiceOrder | undefined>(undefined, { equal: isSame });
  protected readonly saga = signal<Saga | undefined>(undefined, { equal: isSame });

  protected readonly isClosed = computed(() =>
    ['Finalizada', 'Entregue'].includes(this.order()?.status ?? ''),
  );
  protected readonly canRequestBudget = computed(
    () => this.order()?.status === 'Em diagnóstico' && !isActive(this.saga()),
  );
  protected readonly canOverride = computed(() =>
    INITIAL_STATUSES.some((status) => status === this.order()?.status),
  );

  protected readonly mechanicSchema = mechanicSchema;
  protected readonly mechanicFields = computed<readonly Field[]>(() => [
    { name: 'mechanic_name', label: 'Mecânico', size: 'medium' },
    ...(this.order()?.mechanic_name ? [{ name: 'reason', label: 'Motivo da troca' }] : []),
  ]);
  protected readonly prioritySchema = prioritySchema;
  protected readonly priorityFields: readonly Field[] = [
    { name: 'priority', label: 'Prioridade', options: toOptions(PRIORITIES) },
  ];
  protected readonly overrideSchema = overrideSchema;
  protected readonly overrideFields: readonly Field[] = [
    { name: 'status', label: 'Novo status', options: toOptions(INITIAL_STATUSES) },
    { name: 'reason', label: 'Motivo' },
  ];

  ngOnInit(): void {
    this.reload();
    this.followSaga();
  }

  protected assignMechanic(body: MechanicInput): void {
    this.change(this.api.assignMechanic(this.orderId(), body), 'Mecânico definido.');
  }

  protected setPriority(body: Pick<ServiceOrder, 'priority'>): void {
    this.change(this.api.setPriority(this.orderId(), body), 'Prioridade alterada.');
  }

  protected overrideStatus(body: OverrideInput): void {
    this.change(this.api.overrideStatus(this.orderId(), body), 'Status corrigido.');
  }

  protected deliver(): void {
    this.change(this.api.deliver(this.orderId()), 'Veículo entregue.');
  }

  protected requestBudget(body: BudgetRequest): void {
    this.action.run(this.api.requestBudget(this.orderId(), body), (saga) => this.saga.set(saga));
  }

  protected cancelBudget(body: { readonly reason: string }): void {
    this.action.run(this.api.cancelBudget(this.orderId(), body), (saga) => this.saga.set(saga));
  }

  private change(source: Observable<ServiceOrder>, message: string): void {
    this.action.run(source, (order) => {
      this.show(order);
      this.notifications.success(message);
    });
  }

  private show(order: ServiceOrder): void {
    const previous = this.order();
    this.order.set(order);
    if (!isSame(previous, order)) this.changed.emit(order);
  }

  private fetch(): Observable<{ order: ServiceOrder; saga: Saga | undefined }> {
    return forkJoin({ order: this.api.get(this.orderId()), saga: this.api.saga(this.orderId()) });
  }

  private reload(): void {
    this.action.run(this.fetch(), ({ order, saga }) => {
      this.show(order);
      this.saga.set(saga);
    });
  }

  /** A saga anda por mensagens: consulta enquanto estiver ativa e a aba estiver visível. */
  private followSaga(): void {
    timer(REFRESH_MS, REFRESH_MS)
      .pipe(
        filter(() => isActive(this.saga()) && !document.hidden && !this.action.isBusy()),
        // Falha passageira: a próxima volta tenta de novo, sem encher a tela de avisos.
        exhaustMap(() => this.fetch().pipe(catchError(() => EMPTY))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ order, saga }) => {
        this.show(order);
        this.saga.set(saga);
      });
  }
}
