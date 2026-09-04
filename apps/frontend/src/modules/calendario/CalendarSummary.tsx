import type { ResumoCalendario } from '@quero-cuidar/shared';
import { CalendarCheck2, CircleDollarSign, Clock3, TriangleAlert, WalletCards } from 'lucide-react';

import { formatarMoeda } from './calendario-format';

export function CalendarSummary({ resumo }: { resumo: ResumoCalendario }) {
  const cards = [
    {
      label: 'Custo previsto',
      value: formatarMoeda(resumo.valorPrevisto),
      detail: `${resumo.quantidadePlantoes} plantões · ${resumo.quantidadeFolgas} folgas`,
      icon: CircleDollarSign,
    },
    {
      label: 'Horas de assistência',
      value: `${resumo.totalHoras.toLocaleString('pt-BR')}h`,
      detail: `${resumo.horasConfirmadas.toLocaleString('pt-BR')}h cobertas`,
      icon: Clock3,
    },
    {
      label: 'Cobertos',
      value: String(resumo.quantidadeConfirmados),
      detail: `${resumo.quantidadeVagos} vagos · ${resumo.quantidadeFamiliares} familiares`,
      icon: CalendarCheck2,
    },
    {
      label: 'Pago',
      value: formatarMoeda(resumo.valorPago),
      detail: `${formatarMoeda(resumo.valorPendente)} pendente`,
      icon: WalletCards,
    },
  ];
  return (
    <section aria-label="Resumo do período" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <article className="rounded-lg border border-border bg-bg-elevated p-4 shadow-sm" key={card.label}>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-text-muted">{card.label}</p>
              <Icon aria-hidden="true" className="size-4 text-primary" />
            </div>
            <p className="mt-2 text-[22px] font-semibold text-primary">{card.value}</p>
            <p className="mt-1 text-xs text-text-muted">{card.detail}</p>
          </article>
        );
      })}
      {resumo.quantidadeVagos > 0 && (
        <p className="flex items-center gap-2 rounded-md border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning sm:col-span-2 xl:col-span-4">
          <TriangleAlert aria-hidden="true" className="size-4" />
          Existem espaços da escala que ainda precisam de plantonista.
        </p>
      )}
      {resumo.quantidadeDesativados > 0 && (
        <p className="text-sm text-text-muted sm:col-span-2 xl:col-span-4">
          {resumo.quantidadeDesativados} espaço(s) desativado(s) neste período, sem cobrança.
        </p>
      )}
      {resumo.quantidadeFolgas > 0 && (
        <p className="text-sm text-text-muted sm:col-span-2 xl:col-span-4">
          {resumo.quantidadeFolgas} folga(s) da escala 12x36 — sem alerta e sem cobrança.
        </p>
      )}
    </section>
  );
}
