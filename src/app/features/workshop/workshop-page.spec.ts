import { screen } from '@testing-library/angular';

import { open } from '../../testing';
import { WorkshopPage } from './workshop-page';

const QUEUE = '/execution-service/executions/queue';
const at = (status: string) => ({
  service_order_id: 5,
  priority: 'Alta',
  status,
  queued_at: '2026-12-07T10:00:00Z',
});

describe('WorkshopPage', () => {
  it('should take the order from the queue to the end', async () => {
    const { user, reply } = await open(WorkshopPage);
    await reply('GET', QUEUE, [at('Na fila')]);
    const steps = [
      ['Iniciar diagnóstico', 'diagnosis', 'Em diagnóstico'],
      ['Iniciar reparo', 'repair', 'Em reparo'],
      ['Finalizar', 'finish', 'Finalizada'],
    ] as const;
    for (const [label, path, next] of steps) {
      await user.click(screen.getByRole('button', { name: `${label} da OS 5` }));
      await reply('POST', `/execution-service/executions/5/${path}`, at(next));
      await reply('GET', QUEUE, next === 'Finalizada' ? [] : [at(next)]);
    }
    expect(screen.getByText('Nenhuma OS na fila.')).toBeTruthy();
  });
});
