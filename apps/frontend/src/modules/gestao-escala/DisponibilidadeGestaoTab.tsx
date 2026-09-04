import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PagadorEscala, ProfissionalGestaoEscala } from '@quero-cuidar/shared';
import { Check, Clipboard, Search, X } from 'lucide-react';
import { useState } from 'react';

import { getApiErrorMessage } from '@/lib/auth-api';
import { AuditoriaGestao } from './AuditoriaGestao';
import { detectarDatasDisponibilidade } from './detectar-disponibilidade';
import {
  atualizarNecessidadeEspaco,
  buscarFechamentoMes,
  registrarDisponibilidade,
} from './gestao-escala-api';
import {
  formatOpenSpace,
  gerarMensagemAbertura,
  gerarMensagemReposicao,
} from './mensagens-disponibilidade';

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function AvailabilityDialog({
  close,
  mes,
  openSpaces,
  pagadorId,
  profissionais,
}: {
  close: () => void;
  mes: string;
  openSpaces: Awaited<ReturnType<typeof buscarFechamentoMes>>;
  pagadorId: string;
  profissionais: ProfissionalGestaoEscala[];
}) {
  const queryClient = useQueryClient();
  const [profissionalId, setProfissionalId] = useState('');
  const [textoResposta, setTextoResposta] = useState('');
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [aceitarRiscoDuracao, setAceitarRiscoDuracao] = useState(false);
  const selectedHasLongShift = openSpaces.some((space) => selecionados.includes(space.id) &&
    new Date(space.fim).getTime() - new Date(space.inicio).getTime() > 12 * 3600_000);
  const save = useMutation({
    mutationFn: registrarDisponibilidade,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['fechamento-mes-gestao'] });
      void queryClient.invalidateQueries({ queryKey: ['semana-gestao-escala'] });
      close();
    },
  });
  function detect() {
    const dates = detectarDatasDisponibilidade(textoResposta, `${mes}-01`);
    setSelecionados(openSpaces.filter((space) => dates.includes(space.dataLocal)).map((space) => space.id));
  }
  const canSave = Boolean(profissionalId && selecionados.length > 0 && !save.isPending &&
    (!selectedHasLongShift || aceitarRiscoDuracao));
  return (
    <div aria-modal="true" className="scale-approved-modal-backdrop" role="dialog">
      <section className="scale-approved-modal grid gap-4" data-wide="true">
        <div className="flex items-start justify-between"><div><h3 className="text-lg font-bold">Registrar disponibilidade</h3><p className="mt-1 text-xs text-[var(--scale-ink-soft)]">Selecione o profissional e confirme os plantões informados.</p></div><button aria-label="Fechar" type="button" onClick={close}><X className="size-4" /></button></div>
        <label className="grid gap-1 text-xs font-semibold">Cuidador<select className="scale-approved-input" value={profissionalId} onChange={(event) => setProfissionalId(event.target.value)}><option value="">Selecione</option>{profissionais.map((item) => <option key={item.id} value={item.id}>{item.nome} · {item.categoria}</option>)}</select></label>
        <label className="grid gap-1 text-xs font-semibold">Resposta recebida (opcional)<textarea className="min-h-24 rounded-lg border border-[var(--scale-border)] bg-[var(--scale-bg)] p-3 text-sm" placeholder="Ex.: Posso nos dias 05/08, dia 7 e dia 12." value={textoResposta} onChange={(event) => setTextoResposta(event.target.value)} /></label>
        <button className="flex min-h-9 items-center justify-center gap-2 rounded-lg border border-[var(--scale-border)] px-3 text-xs font-semibold" disabled={!textoResposta.trim()} type="button" onClick={detect}><Search className="size-3.5" />Detectar datas no texto</button>
        <div className="grid max-h-56 gap-2 overflow-y-auto">{openSpaces.map((space) => <label className="flex items-start gap-3 rounded-lg border border-[var(--scale-border)] p-3 text-xs" key={space.id}><input checked={selecionados.includes(space.id)} className="mt-0.5" type="checkbox" onChange={() => setSelecionados((current) => current.includes(space.id) ? current.filter((id) => id !== space.id) : [...current, space.id])} /><span>{formatOpenSpace(space).replace('• ', '')}</span></label>)}</div>
        {selectedHasLongShift && <label className="flex gap-2 rounded-lg bg-[var(--scale-amber-soft)] p-3 text-xs"><input checked={aceitarRiscoDuracao} type="checkbox" onChange={(event) => setAceitarRiscoDuracao(event.target.checked)} />Confirmo o risco de duração dos plantões acima de 12 horas.</label>}
        {save.error && <p className="text-xs text-[var(--scale-red)]" role="alert">{getApiErrorMessage(save.error, 'Não foi possível registrar a disponibilidade.')}</p>}
        <button className="min-h-10 rounded-lg bg-[var(--scale-teal)] text-sm font-semibold text-white disabled:opacity-50" disabled={!canSave} type="button" onClick={() => save.mutate({ pagadorId, mes: `${mes}-01`, profissionalId, textoResposta, espacoIds: selecionados, aceitarRiscoDuracao })}>Confirmar disponibilidade</button>
      </section>
    </div>
  );
}

// The three approved cards intentionally share their filter and modal state.
// eslint-disable-next-line complexity
export function DisponibilidadeGestaoTab({ pagadores, profissionais }: { pagadores: PagadorEscala[]; profissionais: ProfissionalGestaoEscala[] }) {
  const queryClient = useQueryClient();
  const [mes, setMes] = useState(currentMonth);
  const [pagadorId, setPagadorId] = useState('');
  const [tipo, setTipo] = useState<'abertura' | 'reposicao'>('reposicao');
  const [copiado, setCopiado] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const monthStart = `${mes}-01`;
  const fechamento = useQuery({
    queryKey: ['fechamento-mes-gestao', monthStart, pagadorId],
    queryFn: () => buscarFechamentoMes(monthStart, pagadorId),
    enabled: Boolean(pagadorId),
  });
  const spaces = fechamento.data ?? [];
  const openSpaces = spaces.filter((space) => space.situacao === 'aberto');
  const selectedPayer = pagadores.find((item) => item.id === pagadorId);
  const message = tipo === 'abertura' ? gerarMensagemAbertura(monthStart) : gerarMensagemReposicao(monthStart, spaces);
  const necessity = useMutation({
    mutationFn: (spaceId: string) => atualizarNecessidadeEspaco(spaceId, false),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['fechamento-mes-gestao'] }),
  });
  async function copyMessage() {
    await navigator.clipboard.writeText(message);
    setCopiado(true);
    window.setTimeout(() => setCopiado(false), 2000);
  }
  return (
    <div className="scale-approved-availability">
      <section className="scale-approved-card">
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_1.25fr_auto]">
          <label className="grid gap-1 text-xs font-semibold">Período<input className="scale-approved-input" type="month" value={mes} onChange={(event) => setMes(event.target.value)} /></label>
          <label className="grid gap-1 text-xs font-semibold">Pagador<select className="scale-approved-input" value={pagadorId} onChange={(event) => setPagadorId(event.target.value)}><option value="">Selecione</option>{pagadores.filter((item) => item.status === 'ativo').map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</select></label>
          <span className="scale-approved-counter whitespace-nowrap" data-level={openSpaces.length > 0 ? 'limit' : 'safe'}>{openSpaces.length} em aberto</span>
        </div>
      </section>
      <section className="scale-approved-card grid gap-3">
        <h2 className="text-sm font-bold">Gerar mensagem para {selectedPayer?.nome ?? 'o pagador'}</h2>
        <div className="grid grid-cols-2 gap-2"><button className="min-h-9 rounded-lg border border-[var(--scale-border)] px-3 text-xs font-semibold" data-active={tipo === 'abertura'} type="button" onClick={() => setTipo('abertura')}>Abertura da escala</button><button className="min-h-9 rounded-lg bg-[var(--scale-teal)] px-3 text-xs font-semibold text-white" type="button" onClick={() => setTipo('reposicao')}>Dias em aberto</button></div>
        <textarea className="min-h-52 rounded-lg border border-[var(--scale-border)] bg-[var(--scale-bg)] p-3 font-mono text-xs leading-5" readOnly value={message} />
        <button className={`flex min-h-10 items-center justify-center gap-2 rounded-lg text-sm font-semibold ${copiado ? 'bg-[var(--scale-sage-soft)] text-[var(--scale-sage)]' : 'bg-[var(--scale-teal)] text-white'}`} disabled={!pagadorId} type="button" onClick={() => void copyMessage()}>{copiado ? <Check className="size-4" /> : <Clipboard className="size-4" />}{copiado ? 'Copiado!' : 'Copiar mensagem'}</button>
      </section>
      <section className="scale-approved-card grid gap-3">
        <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-bold">Dias em aberto</h2><span className="text-xs text-[var(--scale-ink-soft)]">{openSpaces.length} turno(s)</span></div>
        {fechamento.error && <p className="text-xs text-[var(--scale-red)]" role="alert">{getApiErrorMessage(fechamento.error, 'Não foi possível consultar os dias em aberto.')}</p>}
        <div className="grid max-h-[220px] gap-1 overflow-y-auto">{openSpaces.map((space) => <div className="flex items-center justify-between gap-3 border-b border-[var(--scale-border)] py-2 text-xs" key={space.id}><span>{formatOpenSpace(space).replace('• ', '')}</span><button aria-label="Marcar turno como não necessário" className="text-[var(--scale-red)]" disabled={necessity.isPending || !space.podeAlterarNecessidade} title="Não será necessário" type="button" onClick={() => necessity.mutate(space.id)}><X className="size-3.5" /></button></div>)}</div>
        {!pagadorId && <p className="text-xs text-[var(--scale-ink-soft)]">Selecione um pagador para consultar a escala.</p>}
        {pagadorId && openSpaces.length === 0 && !fechamento.isLoading && <p className="text-xs text-[var(--scale-ink-soft)]">Nenhum plantão em aberto neste período.</p>}
        <button className="min-h-10 w-full rounded-lg bg-[var(--scale-amber)] px-4 text-sm font-semibold text-white disabled:opacity-50" disabled={profissionais.length === 0 || openSpaces.length === 0} type="button" onClick={() => setDialogOpen(true)}>Registrar disponibilidade de um profissional</button>
      </section>
      <details className="scale-approved-card"><summary className="cursor-pointer text-sm font-bold">Auditoria da escala</summary><div className="mt-4"><AuditoriaGestao pagadores={pagadores} profissionais={profissionais} /></div></details>
      {dialogOpen && <AvailabilityDialog close={() => setDialogOpen(false)} mes={mes} openSpaces={openSpaces} pagadorId={pagadorId} profissionais={profissionais} />}
    </div>
  );
}
