import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { EspacoFechamentoMes, PagadorEscala } from '@quero-cuidar/shared';
import { Check, Clipboard, MessageCircle } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { atualizarNecessidadeEspaco, buscarFechamentoMes } from './gestao-escala-api';
import {
  formatOpenSpace,
  gerarMensagemAbertura,
  gerarMensagemReposicao,
} from './mensagens-disponibilidade';

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function NeedRow({
  pending,
  space,
  toggle,
}: {
  pending: boolean;
  space: EspacoFechamentoMes;
  toggle: (space: EspacoFechamentoMes) => void;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3 text-sm">
      <span>{formatOpenSpace(space).replace('• ', '')}</span>
      <Button disabled={pending} size="sm" type="button" variant="outline" onClick={() => toggle(space)}>
        {space.situacao === 'nao_necessario' ? 'Voltar a ser necessário' : 'Marcar não necessário'}
      </Button>
    </li>
  );
}

export function MensagensDisponibilidade({ pagadores }: { pagadores: PagadorEscala[] }) {
  const queryClient = useQueryClient();
  const [mes, setMes] = useState(currentMonth);
  const [pagadorId, setPagadorId] = useState('');
  const [tipo, setTipo] = useState<'abertura' | 'reposicao'>('abertura');
  const [copiado, setCopiado] = useState(false);
  const monthStart = `${mes}-01`;
  const fechamento = useQuery({
    queryKey: ['fechamento-mes-gestao', monthStart, pagadorId],
    queryFn: () => buscarFechamentoMes(monthStart, pagadorId),
    enabled: Boolean(pagadorId),
  });
  const necessidade = useMutation({
    mutationFn: (space: EspacoFechamentoMes) =>
      atualizarNecessidadeEspaco(space.id, space.situacao === 'nao_necessario'),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['fechamento-mes-gestao'] }),
  });
  const spaces = fechamento.data ?? [];
  const manageable = spaces.filter(
    (space) => space.podeAlterarNecessidade && ['aberto', 'nao_necessario'].includes(space.situacao),
  );
  const message = tipo === 'abertura'
    ? gerarMensagemAbertura(monthStart)
    : gerarMensagemReposicao(monthStart, spaces);

  async function copyMessage() {
    await navigator.clipboard.writeText(message);
    setCopiado(true);
    window.setTimeout(() => setCopiado(false), 2000);
  }

  return (
    <section className="grid gap-4 rounded-lg border border-border bg-bg-elevated p-5">
      <div className="flex items-center gap-2"><MessageCircle className="size-5 text-primary" /><h3 className="text-lg font-semibold">Mensagens de disponibilidade</h3></div>
      <p className="text-sm text-text-muted">O sistema gera o texto para copiar. Nenhuma mensagem é enviada automaticamente.</p>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium">Mês<input className="rounded-md border border-border bg-bg px-3 py-2" type="month" value={mes} onChange={(event) => setMes(event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">Pagador<select className="rounded-md border border-border bg-bg px-3 py-2" value={pagadorId} onChange={(event) => setPagadorId(event.target.value)}><option value="">Selecione</option>{pagadores.filter((item) => item.status === 'ativo').map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</select></label>
      </div>
      <div className="flex gap-2"><Button type="button" variant={tipo === 'abertura' ? 'default' : 'outline'} onClick={() => setTipo('abertura')}>Abertura</Button><Button type="button" variant={tipo === 'reposicao' ? 'default' : 'outline'} onClick={() => setTipo('reposicao')}>Reposição</Button></div>
      <textarea className="min-h-72 rounded-md border border-border bg-bg p-3 text-sm leading-6" readOnly value={message} />
      <Button disabled={!pagadorId} type="button" onClick={() => void copyMessage()}>{copiado ? <Check className="size-4" /> : <Clipboard className="size-4" />}{copiado ? 'Copiado' : 'Copiar mensagem'}</Button>
      {fechamento.error && <p className="text-sm text-danger" role="alert">{getApiErrorMessage(fechamento.error, 'Não foi possível consultar o fechamento.')}</p>}
      {pagadorId && <div className="grid gap-2"><h4 className="font-semibold">Necessidades abertas ou dispensadas</h4>{manageable.length === 0 ? <p className="text-sm text-text-muted">Nenhum horário disponível para alteração neste mês.</p> : <ul className="grid max-h-80 gap-2 overflow-y-auto">{manageable.map((space) => <NeedRow key={space.id} pending={necessidade.isPending} space={space} toggle={(item) => necessidade.mutate(item)} />)}</ul>}</div>}
    </section>
  );
}
