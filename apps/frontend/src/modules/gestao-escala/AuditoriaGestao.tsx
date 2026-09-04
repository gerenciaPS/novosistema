import { useQuery } from '@tanstack/react-query';
import type { PagadorEscala, ProfissionalGestaoEscala } from '@quero-cuidar/shared';
import { History } from 'lucide-react';
import { useState } from 'react';

import { getApiErrorMessage } from '@/lib/auth-api';
import { listarAuditoriaGestao } from './gestao-escala-api';

function defaultPeriod() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return {
    inicio: `${year}-${month}-01`,
    fim: new Date(year, now.getMonth() + 1, 0, 12).toISOString().slice(0, 10),
  };
}

function dateTime(value: string) {
  return new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

export function AuditoriaGestao({
  pagadores,
  profissionais,
}: {
  pagadores: PagadorEscala[];
  profissionais: ProfissionalGestaoEscala[];
}) {
  const defaults = defaultPeriod();
  const [inicio, setInicio] = useState(defaults.inicio);
  const [fim, setFim] = useState(defaults.fim);
  const [profissionalId, setProfissionalId] = useState('');
  const [pagadorId, setPagadorId] = useState('');
  const [atorId, setAtorId] = useState('');
  const audit = useQuery({
    queryKey: ['auditoria-gestao', inicio, fim, profissionalId, pagadorId, atorId],
    queryFn: () => listarAuditoriaGestao({
      inicio,
      fim,
      ...(profissionalId ? { profissionalId } : {}),
      ...(pagadorId ? { pagadorId } : {}),
      ...(atorId ? { atorId } : {}),
    }),
    enabled: Boolean(inicio && fim && fim >= inicio),
  });
  const actors = [...new Map(
    (audit.data ?? []).filter((item) => item.atorId).map((item) => [item.atorId, item.atorEmail]),
  ).entries()];

  return (
    <section className="grid gap-4 rounded-lg border border-border bg-bg-elevated p-5">
      <div className="flex items-center gap-2"><History className="size-5 text-primary" /><h3 className="text-lg font-semibold">Auditoria da escala</h3></div>
      <div className="grid gap-3 md:grid-cols-5">
        <label className="grid gap-1 text-sm font-medium">Início<input className="rounded-md border border-border bg-bg px-3 py-2" type="date" value={inicio} onChange={(event) => setInicio(event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">Fim<input className="rounded-md border border-border bg-bg px-3 py-2" type="date" value={fim} onChange={(event) => setFim(event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">Profissional<select className="rounded-md border border-border bg-bg px-3 py-2" value={profissionalId} onChange={(event) => setProfissionalId(event.target.value)}><option value="">Todos</option>{profissionais.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-medium">Pagador<select className="rounded-md border border-border bg-bg px-3 py-2" value={pagadorId} onChange={(event) => setPagadorId(event.target.value)}><option value="">Todos</option>{pagadores.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-medium">Responsável<select className="rounded-md border border-border bg-bg px-3 py-2" value={atorId} onChange={(event) => setAtorId(event.target.value)}><option value="">Todos</option>{actors.map(([id, email]) => <option key={id} value={id ?? ''}>{email ?? 'Usuário do sistema'}</option>)}</select></label>
      </div>
      {audit.error && <p className="text-sm text-danger" role="alert">{getApiErrorMessage(audit.error, 'Não foi possível consultar a auditoria.')}</p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead><tr className="border-b border-border"><th className="p-2">Quando</th><th className="p-2">Ação</th><th className="p-2">Plantão</th><th className="p-2">Profissional</th><th className="p-2">Pagador</th><th className="p-2">Responsável</th><th className="p-2">Estado</th></tr></thead>
          <tbody>{(audit.data ?? []).map((item) => <tr className="border-b border-border/60" key={item.id}><td className="p-2">{dateTime(item.criadoEm)}</td><td className="p-2 capitalize">{item.acao}</td><td className="p-2">{item.inicioPlantao ? dateTime(item.inicioPlantao) : item.plantaoId.slice(0, 8)}</td><td className="p-2">{item.profissionalNome ?? '—'}</td><td className="p-2">{item.pagadorNome ?? '—'}</td><td className="p-2">{item.atorEmail ?? 'Sistema'}</td><td className="p-2">{item.statusAnterior ?? '—'} → {item.statusNovo ?? '—'}</td></tr>)}</tbody>
        </table>
        {!audit.isLoading && (audit.data?.length ?? 0) === 0 && <p className="p-5 text-center text-sm text-text-muted">Nenhuma alteração encontrada no período.</p>}
      </div>
    </section>
  );
}
