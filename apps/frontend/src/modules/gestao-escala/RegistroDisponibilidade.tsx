import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PagadorEscala, ProfissionalGestaoEscala } from '@quero-cuidar/shared';
import { AlertTriangle, CalendarCheck2, Search } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { detectarDatasDisponibilidade } from './detectar-disponibilidade';
import {
  buscarFechamentoMes,
  registrarDisponibilidade,
} from './gestao-escala-api';
import { formatOpenSpace } from './mensagens-disponibilidade';

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function hasSelectedLongShift(
  spaces: { id: string; inicio: string; fim: string }[],
  selectedIds: string[],
) {
  return spaces.some((space) => {
    if (!selectedIds.includes(space.id)) return false;
    return new Date(space.fim).getTime() - new Date(space.inicio).getTime() > 12 * 3600_000;
  });
}

function canRegisterAvailability(input: {
  acceptingDurationRisk: boolean;
  hasLongShift: boolean;
  pagadorId: string;
  pending: boolean;
  profissionalId: string;
  selectedCount: number;
}) {
  if (!input.pagadorId || !input.profissionalId || input.selectedCount === 0 || input.pending) {
    return false;
  }
  return !input.hasLongShift || input.acceptingDurationRisk;
}

export function RegistroDisponibilidade({
  pagadores,
  profissionais,
}: {
  pagadores: PagadorEscala[];
  profissionais: ProfissionalGestaoEscala[];
}) {
  const queryClient = useQueryClient();
  const [mes, setMes] = useState(currentMonth);
  const [pagadorId, setPagadorId] = useState('');
  const [profissionalId, setProfissionalId] = useState('');
  const [textoResposta, setTextoResposta] = useState('');
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [aceitarRiscoDuracao, setAceitarRiscoDuracao] = useState(false);
  const monthStart = `${mes}-01`;
  const fechamento = useQuery({
    queryKey: ['fechamento-mes-gestao', monthStart, pagadorId],
    queryFn: () => buscarFechamentoMes(monthStart, pagadorId),
    enabled: Boolean(pagadorId),
  });
  const openSpaces = (fechamento.data ?? []).filter((space) => space.situacao === 'aberto');
  const hasLongShift = hasSelectedLongShift(openSpaces, selecionados);
  const save = useMutation({
    mutationFn: registrarDisponibilidade,
    onSuccess: () => {
      setTextoResposta('');
      setSelecionados([]);
      setAceitarRiscoDuracao(false);
      void queryClient.invalidateQueries({ queryKey: ['fechamento-mes-gestao'] });
      void queryClient.invalidateQueries({ queryKey: ['semana-gestao-escala'] });
    },
  });
  const canRegister = canRegisterAvailability({
    acceptingDurationRisk: aceitarRiscoDuracao,
    hasLongShift,
    pagadorId,
    pending: save.isPending,
    profissionalId,
    selectedCount: selecionados.length,
  });

  function detect() {
    const dates = detectarDatasDisponibilidade(textoResposta, monthStart);
    setSelecionados(openSpaces.filter((space) => dates.includes(space.dataLocal)).map((space) => space.id));
  }

  function toggle(spaceId: string) {
    setSelecionados((current) => current.includes(spaceId)
      ? current.filter((id) => id !== spaceId)
      : [...current, spaceId]);
  }

  return (
    <section className="grid gap-4 rounded-lg border border-border bg-bg-elevated p-5">
      <div className="flex items-center gap-2"><CalendarCheck2 className="size-5 text-primary" /><h3 className="text-lg font-semibold">Registrar disponibilidade respondida</h3></div>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="grid gap-1 text-sm font-medium">Mês<input className="rounded-md border border-border bg-bg px-3 py-2" type="month" value={mes} onChange={(event) => { setMes(event.target.value); setSelecionados([]); }} /></label>
        <label className="grid gap-1 text-sm font-medium">Pagador<select className="rounded-md border border-border bg-bg px-3 py-2" value={pagadorId} onChange={(event) => { setPagadorId(event.target.value); setSelecionados([]); }}><option value="">Selecione</option>{pagadores.filter((item) => item.status === 'ativo').map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-medium">Profissional<select className="rounded-md border border-border bg-bg px-3 py-2" value={profissionalId} onChange={(event) => setProfissionalId(event.target.value)}><option value="">Selecione</option>{profissionais.map((item) => <option key={item.id} value={item.id}>{item.nome} · {item.categoria}</option>)}</select></label>
      </div>
      <label className="grid gap-1 text-sm font-medium">Resposta recebida no WhatsApp (opcional)<textarea className="min-h-28 rounded-md border border-border bg-bg p-3" placeholder="Ex.: Posso nos dias 05/08, dia 7 e dia 12." value={textoResposta} onChange={(event) => setTextoResposta(event.target.value)} /></label>
      <Button className="justify-self-start" disabled={!pagadorId || !textoResposta.trim()} type="button" variant="outline" onClick={detect}><Search className="size-4" />Detectar datas e pré-marcar</Button>
      <div className="grid gap-2"><h4 className="font-semibold">Plantões em aberto</h4>{openSpaces.length === 0 ? <p className="text-sm text-text-muted">Nenhum plantão aberto para este pagador e mês.</p> : <div className="grid max-h-80 gap-2 overflow-y-auto">{openSpaces.map((space) => <label className="flex items-start gap-3 rounded-md border border-border p-3 text-sm" key={space.id}><input checked={selecionados.includes(space.id)} className="mt-1" type="checkbox" onChange={() => toggle(space.id)} /><span>{formatOpenSpace(space).replace('• ', '')}</span></label>)}</div>}</div>
      {selecionados.length > 0 && <p className="flex gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm"><AlertTriangle className="mt-0.5 size-4 shrink-0" />Serão enviados {selecionados.length} convite(s). Eles aparecerão como “não confirmados” e só contarão no limite semanal quando forem aceitos.</p>}
      {hasLongShift && <label className="flex gap-2 rounded-md border border-warning/40 p-3 text-sm"><input checked={aceitarRiscoDuracao} type="checkbox" onChange={(event) => setAceitarRiscoDuracao(event.target.checked)} />Confirmo o risco de duração dos plantões acima de 12 horas.</label>}
      {save.error && <p className="text-sm text-danger" role="alert">{getApiErrorMessage(save.error, 'Não foi possível registrar a disponibilidade.')}</p>}
      {save.isSuccess && <p className="text-sm text-success" role="status">Disponibilidade registrada e convites não confirmados criados.</p>}
      <Button disabled={!canRegister} type="button" onClick={() => save.mutate({ pagadorId, mes: monthStart, profissionalId, textoResposta, espacoIds: selecionados, aceitarRiscoDuracao })}>Registrar e criar convites</Button>
    </section>
  );
}
