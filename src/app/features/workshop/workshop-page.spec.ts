import { screen } from '@testing-library/angular';

import { open } from '../../testing';
import { orderIn, replyCars, replyInShop } from '../../testing-data';
import { WorkshopPage } from './workshop-page';

const QUEUE = '/execution-service/executions/queue';
const at = (status: string) => ({
  service_order_id: 5,
  priority: 'Urgente',
  status,
  queued_at: '2026-12-07T10:00:00Z',
});

describe('WorkshopPage', () => {
  it('should take the car from the queue to the end', async () => {
    const page = await open(WorkshopPage);
    const { user, reply } = page;
    await reply('GET', QUEUE, [at('Na fila')]);
    await replyCars(page);
    await replyInShop(page, [orderIn('Aguardando início')]);
    const steps = [
      ['Iniciar diagnóstico', 'diagnosis', 'Em diagnóstico'],
      ['Iniciar reparo', 'repair', 'Em reparo'],
      ['Finalizar reparo', 'finish', 'Finalizada'],
    ] as const;
    for (const [label, path, next] of steps) {
      await user.click(await screen.findByRole('button', { name: `${label}, ABC1D23` }));
      await reply('POST', `/execution-service/executions/5/${path}`, at(next));
      await reply('GET', QUEUE, next === 'Finalizada' ? [] : [at(next)]);
      if (next !== 'Finalizada') expect(screen.getByText(`${next}, João`)).toBeTruthy();
    }
    expect(screen.getByText('Nenhum carro na fila.')).toBeTruthy();
    expect(screen.getByText('Nenhum carro nos boxes.')).toBeTruthy();
  });

  it('should end a repair that cannot be finished, with the reason', async () => {
    const page = await open(WorkshopPage);
    const { user, reply } = page;
    await reply('GET', QUEUE, [at('Em reparo')]);
    await replyCars(page);
    await replyInShop(page, [orderIn('Em execução')]);
    const toggle = await screen.findByRole('button', { name: 'Não dá para concluir, ABC1D23' });
    await user.click(toggle);
    await user.click(toggle);
    expect(screen.queryByLabelText('O que impede?')).toBeNull();
    await user.click(toggle);
    await user.click(screen.getByRole('button', { name: 'Encerrar reparo' }));
    expect(screen.getByRole('alert').textContent).toContain('Informe o motivo.');
    await user.type(screen.getByLabelText('O que impede?'), 'bloco trincado');
    await user.click(screen.getByRole('button', { name: 'Encerrar reparo' }));
    const sent = await reply('POST', '/execution-service/executions/5/fail', at('Cancelada'));
    expect(sent).toEqual({ reason: 'bloco trincado' });
    await reply('GET', QUEUE, []);
    expect(screen.getByText('Nenhum carro nos boxes.')).toBeTruthy();
  });

  it('should show the queue when the order is unknown', async () => {
    const page = await open(WorkshopPage);
    await page.reply('GET', QUEUE, [at('Na fila')]);
    await replyCars(page);
    await replyInShop(page, []);
    expect(await screen.findByText('SEM PLACA')).toBeTruthy();
  });
});
