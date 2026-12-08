/** As 7 etapas que a oficina e o cliente veem, a partir dos 8 status da OS. */
export const STAGES = [
  'Recebida',
  'Diagnóstico',
  'Aprovação',
  'Pagamento e peças',
  'Reparo',
  'Pronta',
  'Entregue',
] as const;

const STAGE_BY_STATUS: Readonly<Record<string, number>> = {
  Recebida: 0,
  'Em diagnóstico': 1,
  'Aguardando aprovação': 2,
  'Aguardando início': 3,
  'Aguardando compra': 3,
  'Em execução': 4,
  Finalizada: 5,
  Entregue: 6,
};

export function stageOf(status: string): number {
  return STAGE_BY_STATUS[status] ?? 0;
}
