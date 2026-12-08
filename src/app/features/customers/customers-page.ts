import { Component, computed, inject } from '@angular/core';

import { Action } from '../../core/action';
import { Page } from '../../shared/page';
import { RecordForm } from '../../shared/record-form';
import { RecordList } from '../../shared/record-list';
import { Records } from '../../shared/records';
import {
  CUSTOMER_CREATE_FIELDS,
  CUSTOMER_UPDATE_FIELDS,
  Customer,
  CustomerCreate,
  CustomerUpdate,
  CustomersApi,
  DOCUMENT_FIELD,
  customerCreateSchema,
  customerUpdateSchema,
  documentSchema,
} from './customers';

@Component({
  selector: 'app-customers-page',
  imports: [Page, RecordForm, RecordList],
  providers: [Action, Records],
  template: `
    <app-page heading="Clientes" addLabel="Novo cliente" (add)="records.startCreating()">
      <app-record-list
        appList
        [headers]="['ID', 'Nome', 'E-mail']"
        [rows]="rows()"
        [selected]="records.selected()?.id"
        [isLoading]="records.action.isBusy()"
        (picked)="records.open($event)"
      />
      @if (records.isCreating()) {
        <h2 class="detail-title-text">Novo cliente</h2>
        <app-record-form
          [fields]="createFields"
          [schema]="createSchema"
          [isBusy]="records.action.isBusy()"
          (saved)="create($event)"
        />
      } @else if (records.selected(); as customer) {
        <h2 class="detail-title-text">Cliente #{{ customer.id }} ({{ customer.status }})</h2>
        <app-record-form
          [fields]="updateFields"
          [schema]="updateSchema"
          [value]="customer"
          [isBusy]="records.action.isBusy()"
          (saved)="update(customer.id, $event)"
        />
        <section class="action-section">
          <h3>Documentos</h3>
          <p class="note">{{ customer.documents.join(', ') }}</p>
          <app-record-form
            submitLabel="Adicionar documento"
            [fields]="documentFields"
            [schema]="documentSchema"
            [value]="customer"
            [isBusy]="records.action.isBusy()"
            (saved)="addDocument(customer.id, $event.document)"
          />
        </section>
      } @else {
        <p class="model-detail-message">Nenhum cliente selecionado.</p>
      }
    </app-page>
  `,
})
export class CustomersPage {
  private readonly api = inject(CustomersApi);

  protected readonly records = inject<Records<Customer>>(Records);
  protected readonly createFields = CUSTOMER_CREATE_FIELDS;
  protected readonly createSchema = customerCreateSchema;
  protected readonly updateFields = CUSTOMER_UPDATE_FIELDS;
  protected readonly updateSchema = customerUpdateSchema;
  protected readonly documentFields = [DOCUMENT_FIELD];
  protected readonly documentSchema = documentSchema;
  protected readonly rows = computed(() =>
    this.records.items().map(({ id, name, email }) => ({ id, cells: [id, name, email] })),
  );

  constructor() {
    this.records.load(this.api.list());
  }

  protected create(body: CustomerCreate): void {
    this.records.save(this.api.create(body), 'Cliente cadastrado.');
  }

  protected update(id: number, body: CustomerUpdate): void {
    this.records.save(this.api.update(id, body), 'Cliente atualizado.');
  }

  protected addDocument(id: number, document: string): void {
    this.records.save(this.api.addDocument(id, document), 'Documento adicionado.');
  }
}
