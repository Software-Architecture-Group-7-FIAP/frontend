import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Action } from '../../core/action';
import { Field } from '../../shared/field';
import { Plate } from '../../shared/plate';
import { RecordForm } from '../../shared/record-form';
import { STAGES, stageOf } from '../../shared/stages';
import { CustomerOrder, TrackingApi, cpfSchema } from './tracking';

const DELIVERED = 'Entregue';

/** Uma frase por etapa, na ordem de `STAGES`. */
const HEADINGS = [
  'Seu carro chegou à oficina',
  'Seu carro está em diagnóstico',
  'Falta você aprovar o orçamento',
  'Seu carro espera o pagamento ou uma peça',
  'Seu carro está em reparo',
  'Seu carro está pronto para retirar',
  'Seu carro foi entregue',
] as const;

@Component({
  selector: 'app-tracking-page',
  imports: [DatePipe, Plate, RecordForm, RouterLink],
  providers: [Action],
  templateUrl: './tracking-page.html',
  styleUrl: './tracking-page.css',
})
export class TrackingPage {
  private readonly api = inject(TrackingApi);
  private readonly orders = signal<readonly CustomerOrder[] | undefined>(undefined);

  protected readonly action = inject(Action);
  protected readonly schema = cpfSchema;
  protected readonly fields: readonly Field[] = [
    { name: 'cpf', label: 'CPF', placeholder: '000.000.000-00', inputmode: 'numeric' },
  ];
  protected readonly stages = STAGES;
  protected readonly result = computed(() => {
    const orders = this.orders()?.map((order) => {
      const stage = stageOf(order.status);
      return { ...order, stage, heading: HEADINGS[stage] };
    });
    return (
      orders && {
        current: orders.filter(({ status }) => status !== DELIVERED),
        past: orders.filter(({ status }) => status === DELIVERED),
      }
    );
  });

  protected search(cpf: string): void {
    this.action.run(this.api.orders(cpf), (orders) => this.orders.set(orders));
  }

  protected clear(): void {
    this.orders.set(undefined);
  }
}
