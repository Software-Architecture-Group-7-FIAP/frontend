import { DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  numberAttribute,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  EMPTY,
  Observable,
  catchError,
  exhaustMap,
  filter,
  forkJoin,
  map,
  of,
  switchMap,
  timer,
} from 'rxjs';

import { Action } from '../../core/action';
import { Notifications } from '../../core/notifications';
import { PageLoad } from '../../core/page-load';
import { Field, toOptions } from '../../shared/field';
import { Lane } from '../../shared/lane';
import { PageState } from '../../shared/page-state';
import { RecordForm } from '../../shared/record-form';
import { stageOf } from '../../shared/stages';
import { BudgetLines } from '../budgets/budget-lines';
import { Budget, BudgetsApi } from '../budgets/budgets';
import { Cars, CarsApi, carOf } from '../vehicles/cars';
import { nextStep, undoneSteps } from './next-step';
import {
  INITIAL_STATUSES,
  MechanicInput,
  OverrideInput,
  PRIORITIES,
  Priority,
  Saga,
  ServiceOrder,
  ServiceOrdersApi,
  cancelSchema,
  isActive,
  isCancellable,
  mechanicSchema,
  overrideSchema,
  prioritySchema,
} from './service-orders';

const REFRESH_MS = 4_000;

interface OrderData {
  readonly cars: Cars;
  readonly order: ServiceOrder;
  readonly saga: Saga | undefined;
  readonly budget: Budget | undefined;
}

type Panel = 'mechanic' | 'priority' | 'status' | 'cancel';

/** A resposta repetida não pode trocar a referência: isso apagaria o que está sendo digitado. */
function isSame(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

@Component({
  selector: 'app-order-page',
  imports: [BudgetLines, DatePipe, Lane, PageState, RecordForm, RouterLink],
  providers: [Action, PageLoad],
  templateUrl: './order-page.html',
  styleUrl: './order-page.css',
})
export class OrderPage implements OnInit {
  readonly id = input.required({ transform: numberAttribute });

  private readonly api = inject(ServiceOrdersApi);
  private readonly budgets = inject(BudgetsApi);
  private readonly cars = inject(CarsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly notifications = inject(Notifications);

  protected readonly action = inject(Action);
  protected readonly load = inject<PageLoad<OrderData>>(PageLoad);
  protected readonly order = computed(() => this.load.data()?.order, { equal: isSame });
  protected readonly saga = computed(() => this.load.data()?.saga, { equal: isSame });
  protected readonly budget = computed(() => this.load.data()?.budget, { equal: isSame });
  protected readonly panel = signal<Panel | undefined>(undefined);

  protected readonly view = computed(() => {
    const order = this.order();
    const saga = this.saga();
    if (!order) return undefined;
    const car = carOf(this.load.data()?.cars ?? new Map(), order.vehicle_id);
    return {
      order,
      car,
      stage: stageOf(order.status),
      step: nextStep(order, saga, car.owner),
      undone: undoneSteps(order, saga, this.budget()),
      // Enquanto o novo é gerado, o último ainda é o da tentativa anterior.
      budget: saga?.status === 'STARTED' ? undefined : this.budget(),
      history: [...order.history].reverse(),
      isOpen: !['Finalizada', 'Entregue'].includes(order.status),
      approvalUrl: saga?.status === 'AWAITING_APPROVAL' ? saga.approval_url : null,
      isShort: saga?.status === 'PREPARING' && saga.stock === 'SHORTAGE',
      canCancel: saga !== undefined && isCancellable(saga),
      canBudget: order.status === 'Em diagnóstico' && !isActive(saga),
      canOverride: INITIAL_STATUSES.some((status) => status === order.status),
    };
  });

  protected readonly mechanicSchema = mechanicSchema;
  protected readonly mechanicFields = computed<readonly Field[]>(() => [
    { name: 'mechanic_name', label: 'Mecânico' },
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
  protected readonly cancelSchema = cancelSchema;
  protected readonly cancelFields: readonly Field[] = [
    { name: 'reason', label: 'Motivo do cancelamento' },
  ];

  ngOnInit(): void {
    this.load.start(
      forkJoin([this.cars.all(), this.fetch()]).pipe(map(([cars, state]) => ({ cars, ...state }))),
    );
    this.followSaga();
  }

  protected toggle(panel: Panel): void {
    this.panel.update((open) => (open === panel ? undefined : panel));
  }

  protected assignMechanic(body: MechanicInput): void {
    this.change(this.api.assignMechanic(this.id(), body), 'Mecânico definido.');
  }

  protected setPriority(body: { readonly priority: Priority }): void {
    this.change(this.api.setPriority(this.id(), body), 'Prioridade alterada.');
  }

  protected overrideStatus(body: OverrideInput): void {
    this.change(this.api.overrideStatus(this.id(), body), 'Status corrigido.');
  }

  protected deliver(): void {
    this.change(this.api.deliver(this.id()), 'Carro entregue.');
  }

  protected cancelBudget(body: { readonly reason: string }): void {
    this.action.run(this.api.cancelBudget(this.id(), body), (saga) => {
      this.update({ saga });
      this.panel.set(undefined);
    });
  }

  protected copyLink(url: string): void {
    navigator.clipboard.writeText(url).then(
      () => this.notifications.success('Link copiado.'),
      () => this.notifications.error('Não deu para copiar. Use "Ver como cliente".'),
    );
  }

  private change(source: Observable<ServiceOrder>, message: string): void {
    this.action.run(source, (order) => {
      this.update({ order });
      this.panel.set(undefined);
      this.notifications.success(message);
    });
  }

  private update(change: Partial<OrderData>): void {
    this.load.data.update((data) => data && { ...data, ...change });
  }

  /** A lista de orçamentos é grande: só busca quando a saga mudou. */
  private fetch(): Observable<Omit<OrderData, 'cars'>> {
    return forkJoin({ order: this.api.get(this.id()), saga: this.api.saga(this.id()) }).pipe(
      switchMap((state) => {
        const isKnown = isSame(state.saga, this.saga());
        const budget = isKnown ? of(this.budget()) : this.latestBudget();
        return budget.pipe(map((found) => ({ ...state, budget: found })));
      }),
    );
  }

  /** A OS abre mesmo com o billing fora: só faltam as linhas do orçamento. */
  private latestBudget(): Observable<Budget | undefined> {
    return this.budgets.list().pipe(
      map((budgets) => budgets.find((budget) => budget.service_order_id === this.id())),
      catchError(() => of(this.budget())),
    );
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
      .subscribe((state) => this.update(state));
  }
}
