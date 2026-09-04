import type { ExtratoFinanceiroItem } from '@quero-cuidar/shared';

export const statusPagamentoLabel: Record<ExtratoFinanceiroItem['statusPagamento'], string> = {
  PENDING: 'Pendente',
  RECEIVED: 'Recebido',
  CONFIRMED: 'Confirmado',
  OVERDUE: 'Vencido',
  REFUNDED: 'Estornado',
  CHARGEBACK: 'Contestado',
  CANCELLED: 'Cancelado',
};

export function mesAtualLocal(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  return `${year}-${month}`;
}

export function mesAnterior(mes: string) {
  const [year, month] = mes.split('-').map(Number) as [number, number];
  const previousYear = month === 1 ? year - 1 : year;
  const previousMonth = month === 1 ? 12 : month - 1;
  return `${previousYear}-${String(previousMonth).padStart(2, '0')}`;
}

export function formatMonth(mes: string) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(
    new Date(`${mes}-01T12:00:00-03:00`),
  );
}

export function calcularComparacaoMensal(atual: number, anterior: number) {
  const diferenca = Math.round((atual - anterior + Number.EPSILON) * 100) / 100;
  return {
    diferenca,
    percentual: anterior > 0 ? Math.round((Math.abs(diferenca) / anterior) * 1_000) / 10 : null,
  };
}

function csvCell(value: string | number) {
  const text = String(value);
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function gerarCsvFinanceiro(itens: ExtratoFinanceiroItem[]) {
  const header = [
    'Data',
    'Plantao',
    'Metodo',
    'Status',
    'Valor bruto',
    'Taxa',
    'Valor liquido',
    'Repasse',
  ];
  const rows = itens.map((item) => [
    new Intl.DateTimeFormat('pt-BR').format(new Date(item.inicio)),
    item.plantaoId,
    item.metodo,
    statusPagamentoLabel[item.statusPagamento],
    item.valorBruto.toFixed(2).replace('.', ','),
    item.taxaPlataforma.toFixed(2).replace('.', ','),
    item.valorLiquido.toFixed(2).replace('.', ','),
    item.repasseStatus,
  ]);
  return `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(';')).join('\n')}`;
}

export function baixarCsvFinanceiro(itens: ExtratoFinanceiroItem[], mes: string) {
  const blob = new Blob([gerarCsvFinanceiro(itens)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `extrato-financeiro-${mes}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
