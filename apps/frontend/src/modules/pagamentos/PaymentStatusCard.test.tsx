import type { Pagamento } from '@quero-cuidar/shared';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PaymentStatusCard } from './PaymentStatusCard';

const pagamento: Pagamento = {
  id: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c',
  plantaoId: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
  metodo: 'PIX',
  valorBruto: 200,
  taxaPlataforma: 30,
  taxaSelo: 'sem_selo',
  taxaPercentual: 0.15,
  taxaPolitica: 'selo_versionada',
  valorLiquido: 170,
  status: 'RECEIVED',
  repasseStatus: 'pendente',
  estornoStatus: 'nenhum',
  confirmacaoCheckinStatus: 'confirmado',
  confirmadoCheckinEm: '2026-07-27T12:05:00.000Z',
  invoiceUrl: null,
  pixQrCode: null,
  pixCopiaCola: null,
  boletoUrl: null,
  contestacaoAte: '2026-07-28T12:00:00.000Z',
  pagoEm: '2026-07-27T12:00:00.000Z',
  transferidoEm: null,
  estornadoEm: null,
  criadoEm: '2026-07-27T11:00:00.000Z',
  atualizadoEm: '2026-07-27T12:00:00.000Z',
};

describe('PaymentStatusCard', () => {
  it('diferencia recebimento da liberacao ao profissional', () => {
    render(<PaymentStatusCard pagamento={pagamento} />);
    expect(screen.getByText('Pagamento recebido')).toBeInTheDocument();
    expect(screen.getByText(/Aguardando finalizacao e prazo de contestacao/i)).toBeInTheDocument();
    expect(screen.getByText(/Cobranca confirmada para este plantao/i)).toBeInTheDocument();
    expect(screen.getByText(/15%.*Sem selo/i)).toBeInTheDocument();
  });
});
