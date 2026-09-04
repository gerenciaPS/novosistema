import type { NegociacaoPlantao, Plantao, Usuario } from '@quero-cuidar/shared';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { formatMoney } from './plantao-format';

interface PlantaoNegotiationProps {
  usuario: Usuario;
  plantao: Plantao;
  negociacoes: NegociacaoPlantao[];
  isPending: boolean;
  onPropor: (valorProposto: number, observacoes: string) => void;
  onAceitar: (negociacaoId: string) => void;
  onRecusar: (negociacaoId: string) => void;
}

const statusLabel: Record<NegociacaoPlantao['status'], string> = {
  proposta: 'Aguardando resposta',
  contraproposta: 'Aguardando resposta',
  aceita: 'Aceita',
  recusada: 'Recusada',
  sem_acordo: 'Encerrada sem acordo',
};

// A mesma superficie apresenta os estados mutuamente exclusivos de proposta, resposta e aceite.
// eslint-disable-next-line complexity
export function PlantaoNegotiation({
  usuario,
  plantao,
  negociacoes,
  isPending,
  onPropor,
  onAceitar,
  onRecusar,
}: PlantaoNegotiationProps) {
  const [valor, setValor] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [confirmarAceiteId, setConfirmarAceiteId] = useState<string | null>(null);
  const ultima = negociacoes.at(-1);
  const papelUsuario = usuario.tipo === 'familia' ? 'familia' : 'profissional';
  const propostaPendente =
    ultima && ['proposta', 'contraproposta'].includes(ultima.status) ? ultima : undefined;
  const isCounterparty = propostaPendente?.proponente !== papelUsuario;
  const podeIniciar =
    usuario.tipo === 'familia' && plantao.status === 'convite_enviado' && negociacoes.length === 0;
  const podeContrapor =
    plantao.status === 'em_negociacao' &&
    Boolean(propostaPendente && isCounterparty && propostaPendente.rodada < 3);
  const podeResponder = plantao.status === 'em_negociacao' && Boolean(propostaPendente && isCounterparty);
  const piso = plantao.valorBruto * 0.7;

  const submit = () => {
    const valorProposto = Number(valor.replace(',', '.'));
    if (!Number.isFinite(valorProposto) || valorProposto <= 0) return;
    onPropor(valorProposto, observacoes);
    setValor('');
    setObservacoes('');
  };

  return (
    <section className="grid gap-4 border-y border-border py-5" aria-labelledby="negociacao-title">
      <div>
        <h3 className="font-semibold" id="negociacao-title">
          Negociacao do plantao
        </h3>
        <p className="mt-1 text-sm text-text-muted">
          Ate 3 rodadas. O menor valor permitido e {formatMoney(piso)}.
        </p>
      </div>

      {negociacoes.length > 0 && (
        <ol className="grid gap-3">
          {negociacoes.map((negociacao) => (
            <li className="rounded-md border border-border p-4" key={negociacao.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">
                  Rodada {negociacao.rodada} · {formatMoney(negociacao.valorProposto)}
                </p>
                <span className="text-sm text-text-muted">{statusLabel[negociacao.status]}</span>
              </div>
              <p className="mt-1 text-sm text-text-muted">
                Proposta da {negociacao.proponente}
                {negociacao.observacoes ? ` · ${negociacao.observacoes}` : ''}
              </p>
            </li>
          ))}
        </ol>
      )}

      {(podeIniciar || podeContrapor) && (
        <div className="grid gap-3 rounded-md bg-surface p-4">
          <label className="grid gap-1 text-sm font-medium" htmlFor="valor-negociacao">
            {podeIniciar ? 'Valor proposto' : 'Contraproposta'}
            <input
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              id="valor-negociacao"
              inputMode="decimal"
              min={piso}
              placeholder={formatMoney(piso)}
              type="number"
              value={valor}
              onChange={(event) => setValor(event.target.value)}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium" htmlFor="observacoes-negociacao">
            Observacoes (opcional)
            <textarea
              className="min-h-20 rounded-md border border-border bg-bg p-3"
              id="observacoes-negociacao"
              maxLength={1000}
              value={observacoes}
              onChange={(event) => setObservacoes(event.target.value)}
            />
          </label>
          <Button disabled={isPending || !valor} onClick={submit} type="button">
            Enviar {podeIniciar ? 'proposta' : 'contraproposta'}
          </Button>
        </div>
      )}

      {podeResponder && propostaPendente && confirmarAceiteId !== propostaPendente.id && (
        <div className="flex flex-wrap gap-3">
          <Button
            disabled={isPending}
            onClick={() => setConfirmarAceiteId(propostaPendente.id)}
            type="button"
          >
            Aceitar proposta
          </Button>
          <Button
            disabled={isPending}
            onClick={() => onRecusar(propostaPendente.id)}
            type="button"
            variant="outline"
          >
            Recusar proposta
          </Button>
        </div>
      )}

      {podeResponder && propostaPendente && confirmarAceiteId === propostaPendente.id && (
        <div className="grid gap-3 rounded-md border border-warning/40 bg-warning/10 p-4" role="alert">
          <p className="font-medium">Confirme o aceite definitivo</p>
          <p className="text-sm text-text-muted">
            O valor de {formatMoney(propostaPendente.valorProposto)} sera travado para este plantao e
            nao podera ser renegociado.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              disabled={isPending}
              onClick={() => onAceitar(propostaPendente.id)}
              type="button"
            >
              Confirmar aceite definitivo
            </Button>
            <Button
              disabled={isPending}
              onClick={() => setConfirmarAceiteId(null)}
              type="button"
              variant="ghost"
            >
              Voltar
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
