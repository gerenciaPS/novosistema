import type { Pagamento } from '@quero-cuidar/shared';
import { CheckCircle2, Clock3, ShieldCheck } from 'lucide-react';

import { formatMoney } from '@/modules/plantoes/plantao-format';
import { formatTaxaPercentual, seloTaxaLabel } from './taxa-format';

const statusLabels: Record<Pagamento['status'], string> = {
  PENDING: 'Aguardando pagamento',
  RECEIVED: 'Pagamento recebido',
  CONFIRMED: 'Pagamento confirmado',
  OVERDUE: 'Pagamento vencido',
  REFUNDED: 'Pagamento estornado',
  CHARGEBACK: 'Pagamento contestado',
  CANCELLED: 'Cobranca cancelada',
};

const repasseLabels: Record<Pagamento['repasseStatus'], string> = {
  pendente: 'Aguardando finalizacao e prazo de contestacao',
  processando: 'Repasse em processamento',
  concluido: 'Repasse concluido',
  falhou: 'Repasse sera tentado novamente',
  bloqueado: 'Repasse bloqueado',
};

const checkinLabels: Record<Pagamento['confirmacaoCheckinStatus'], string> = {
  aguardando_checkin: 'Aguardando check-in para confirmar a cobranca',
  pagamento_pendente: 'Check-in realizado; pagamento ainda pendente no provedor',
  confirmado: 'Cobranca confirmada para este plantao apos o check-in',
};

export function PaymentStatusCard({ pagamento }: { pagamento: Pagamento }) {
  const paid = ['RECEIVED', 'CONFIRMED'].includes(pagamento.status);
  return (
    <section className="grid gap-4 rounded-md border border-border bg-bg-elevated p-5">
      <div className="flex items-start gap-3">
        {paid ? (
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-6 text-success" />
        ) : (
          <Clock3 aria-hidden="true" className="mt-0.5 size-6 text-warning" />
        )}
        <div>
          <h3 className="font-semibold">{statusLabels[pagamento.status]}</h3>
          <p className="mt-1 text-sm text-text-muted">
            Valor do plantao: {formatMoney(pagamento.valorBruto)}
          </p>
          <p className="mt-1 text-sm text-text-muted">
            Intermediação: {formatMoney(pagamento.taxaPlataforma)} (
            {formatTaxaPercentual(pagamento.taxaPercentual)} · {seloTaxaLabel[pagamento.taxaSelo]})
          </p>
        </div>
      </div>
      <div className="flex items-start gap-3 border-t border-border pt-4">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 text-primary" />
        <div>
          <p className="text-sm font-medium">Confirmacao do check-in</p>
          <p className="mt-1 text-sm text-text-muted">
            {checkinLabels[pagamento.confirmacaoCheckinStatus]}
          </p>
        </div>
      </div>
      <div className="flex items-start gap-3 border-t border-border pt-4">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 text-primary" />
        <div>
          <p className="text-sm font-medium">Repasse ao profissional</p>
          <p className="mt-1 text-sm text-text-muted">
            {repasseLabels[pagamento.repasseStatus]} · liquido {formatMoney(pagamento.valorLiquido)}
          </p>
        </div>
      </div>
    </section>
  );
}
