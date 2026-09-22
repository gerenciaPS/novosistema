/* eslint-disable max-lines */
import type { EspacoEscalaCalendario } from '@quero-cuidar/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  BriefcaseBusiness,
  Clock3,
  MessageSquareText,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { useModalFocus } from '@/components/ui/use-modal-focus';
import { getApiErrorMessage } from '@/lib/auth-api';
import {
  atualizarObservacaoEspaco,
  atualizarHorarioEspaco,
  desativarEspaco,
  escalarFamiliar,
  reativarEspaco,
  removerFamiliar,
} from './calendario-api';
import { formatarHora, formatarMoeda, statusEspacoLabel } from './calendario-format';

function dataHoraLocal(value: string) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(new Date(value))
    .replace(' ', 'T');
}

function urlEscalar(espaco: EspacoEscalaCalendario, tipo: 'convite_direto' | 'demanda_aberta') {
  const params = new URLSearchParams({
    pacienteId: espaco.pacienteId,
    espacoId: espaco.id,
    inicio: dataHoraLocal(espaco.inicio),
    fim: dataHoraLocal(espaco.fim),
    valor: String(espaco.valorPrevisto || ''),
    tipo,
  });
  return `/plantoes/novo?${params.toString()}`;
}

// O detalhe concentra as ações válidas para cada estado do espaço.
// eslint-disable-next-line complexity
export function CalendarSlotDialog({
  espaco,
  onClose,
  onUpdated,
}: {
  espaco: EspacoEscalaCalendario;
  onClose: () => void;
  onUpdated?: (espacoId: string) => void;
}) {
  const queryClient = useQueryClient();
  const dialogRef = useModalFocus(onClose);
  const [modo, setModo] = useState<'acoes' | 'familiar' | 'desativar' | 'horario'>('acoes');
  const [familiar, setFamiliar] = useState({ nome: '', vinculo: '', telefone: '', observacao: '' });
  const [motivo, setMotivo] = useState('');
  const [observacao, setObservacao] = useState(espaco.observacao);
  const [horario, setHorario] = useState({
    inicio: dataHoraLocal(espaco.inicio),
    fim: dataHoraLocal(espaco.fim),
  });
  const concluir = async () => {
    await queryClient.invalidateQueries({ queryKey: ['calendario'] });
    onUpdated?.(espaco.id);
    onClose();
  };
  const familiarMutation = useMutation({
    mutationFn: () => escalarFamiliar(espaco.id, familiar),
    onSuccess: concluir,
  });
  const removerFamiliarMutation = useMutation({
    mutationFn: () => removerFamiliar(espaco.id),
    onSuccess: concluir,
  });
  const desativarMutation = useMutation({
    mutationFn: () => desativarEspaco(espaco.id, { motivo }),
    onSuccess: concluir,
  });
  const reativarMutation = useMutation({
    mutationFn: () => reativarEspaco(espaco.id),
    onSuccess: concluir,
  });
  const observacaoMutation = useMutation({
    mutationFn: () => atualizarObservacaoEspaco(espaco.id, { observacao }),
    onSuccess: concluir,
  });
  const horarioMutation = useMutation({
    mutationFn: () =>
      atualizarHorarioEspaco(espaco.id, {
        inicio: new Date(`${horario.inicio}:00-03:00`).toISOString(),
        fim: new Date(`${horario.fim}:00-03:00`).toISOString(),
      }),
    onSuccess: concluir,
  });
  const mutationError =
    familiarMutation.error ??
    removerFamiliarMutation.error ??
    desativarMutation.error ??
    reativarMutation.error ??
    observacaoMutation.error ??
    horarioMutation.error;
  const error = mutationError
    ? getApiErrorMessage(mutationError, 'Não foi possível atualizar este espaço.')
    : '';
  const plantaoIds = espaco.plantaoIds ?? (espaco.plantaoId ? [espaco.plantaoId] : []);
  const profissionais = espaco.profissionais ?? (espaco.profissional ? [espaco.profissional] : []);
  const familiares = espaco.familiares ?? (espaco.familiar ? [espaco.familiar] : []);
  const possuiContrato = plantaoIds.length > 0;
  const possuiConfirmado = ['confirmado', 'em_andamento', 'finalizado'].includes(espaco.status);
  const ativo = espaco.status !== 'desativado' && espaco.status !== 'folga_escala';
  const podePublicar = ativo && espaco.escalaId && !possuiContrato;

  return createPortal(
    <div
      aria-labelledby="detalhe-espaco-titulo"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-end bg-text/45 p-0 backdrop-blur-[2px] sm:place-items-center sm:p-4"
      role="dialog"
    >
      <section
        className="max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl border border-border bg-bg-elevated p-5 shadow-modal sm:max-w-xl sm:rounded-2xl"
        ref={dialogRef}
      >
        <header className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-sm font-semibold text-primary">Espaço da escala</p>
            <h2 className="mt-1 text-xl font-semibold" id="detalhe-espaco-titulo">
              {formatarHora(espaco.inicio)}–{formatarHora(espaco.fim)}
            </h2>
            <p className="mt-1 text-sm text-text-muted">{statusEspacoLabel[espaco.status]}</p>
          </div>
          <button
            aria-label="Fechar detalhes"
            className="rounded-md p-2 hover:bg-surface"
            type="button"
            onClick={onClose}
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        <dl className="mt-4 grid gap-3 rounded-lg border border-border bg-bg p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-text-muted">Quem está escalado</dt>
            <dd className="mt-1 font-medium">
              {espaco.status === 'folga_escala'
                ? 'Ninguém — dia inativo'
                : espaco.status === 'desativado'
                  ? 'Ninguém — horário desativado'
                  : [
                      ...profissionais.map((item) => item.nome),
                      ...familiares.map((item) => item.nome),
                    ].join(', ') || 'Ninguém — plantão vago'}
            </dd>
          </div>
          <div>
            <dt className="text-text-muted">Categoria</dt>
            <dd className="mt-1 font-medium">
              {[
                ...profissionais.map((item) => item.categoria),
                ...familiares.map((item) => `Familiar · ${item.vinculo}`),
              ].join(', ') || 'A definir'}
            </dd>
          </div>
          <div>
            <dt className="text-text-muted">Projeção externa</dt>
            <dd className="mt-1 font-medium">
              {profissionais.length === 0
                ? 'Sem cobrança externa'
                : formatarMoeda(espaco.valorPrevisto)}
            </dd>
          </div>
          <div>
            <dt className="text-text-muted">Situação</dt>
            <dd className="mt-1 font-medium">
              {espaco.pendencia ?? statusEspacoLabel[espaco.status]}
            </dd>
          </div>
        </dl>

        {modo === 'acoes' && (
          <div className="mt-5 grid gap-5">
            {ativo && espaco.escalaId && (
              <section className="grid gap-3">
                <div>
                  <h3 className="font-semibold">Adicionar cobertura</h3>
                  <p className="mt-1 text-sm text-text-muted">
                    Um único bloco pode reunir mais de um profissional e também familiares.
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Button asChild>
                    <Link to={urlEscalar(espaco, 'convite_direto')}>
                      <BriefcaseBusiness aria-hidden="true" className="size-4" /> Adicionar
                      profissional
                    </Link>
                  </Button>
                  {podePublicar && (
                    <Button asChild variant="outline">
                      <Link to={urlEscalar(espaco, 'demanda_aberta')}>Publicar oportunidade</Link>
                    </Button>
                  )}
                  <Button variant="outline" type="button" onClick={() => setModo('familiar')}>
                    <UserRound aria-hidden="true" className="size-4" /> Adicionar familiar
                  </Button>
                </div>
              </section>
            )}
            {ativo && espaco.escalaId && (
              <section className="grid gap-2 border-t border-border pt-5">
                <h3 className="font-semibold">Editar este plantão</h3>
                {!possuiConfirmado ? (
                  <Button variant="outline" type="button" onClick={() => setModo('horario')}>
                    <Clock3 aria-hidden="true" className="size-4" /> Editar horário
                  </Button>
                ) : (
                  <p className="text-sm text-text-muted">
                    Para alterar o horário confirmado, abra o contrato e use o reagendamento.
                  </p>
                )}
                {!possuiConfirmado && (
                  <Button variant="ghost" type="button" onClick={() => setModo('desativar')}>
                    <Ban aria-hidden="true" className="size-4" /> Cancelar ou desativar este plantão
                  </Button>
                )}
              </section>
            )}
            {possuiContrato && (
              <section className="grid gap-2">
                <p className="text-sm text-text-muted">
                  {plantaoIds.length} contratação(ões) profissional(is) neste mesmo bloco.
                </p>
                {plantaoIds.map((plantaoId, index) => (
                  <Button asChild key={plantaoId} variant="outline">
                    <Link to={`/plantoes/${plantaoId}`}>
                      Abrir contrato {index + 1} · reagendar ou cancelar
                    </Link>
                  </Button>
                ))}
              </section>
            )}
            {familiares.length > 0 && (
              <section className="grid gap-2">
                <p className="flex items-center gap-2 text-sm font-medium">
                  <UsersRound aria-hidden="true" className="size-4" /> {familiares.length}{' '}
                  familiar(es)
                </p>
                {familiares.map((item) => (
                  <p className="text-sm text-text-muted" key={`${item.nome}-${item.telefone}`}>
                    {item.nome} · {item.vinculo} · {item.telefone}
                  </p>
                ))}
                <Button
                  disabled={removerFamiliarMutation.isPending}
                  variant="outline"
                  type="button"
                  onClick={() => removerFamiliarMutation.mutate()}
                >
                  Remover familiares deste plantão
                </Button>
              </section>
            )}
            {espaco.status === 'desativado' && (
              <section className="grid gap-2 rounded-lg border border-border p-4">
                <p className="text-sm">
                  <strong>Motivo:</strong> {espaco.motivoDesativacao}
                </p>
                <Button
                  disabled={reativarMutation.isPending}
                  type="button"
                  onClick={() => reativarMutation.mutate()}
                >
                  Reativar plantão
                </Button>
              </section>
            )}
            {espaco.escalaId && (
              <form
                className="grid gap-3 border-t border-border pt-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  observacaoMutation.mutate();
                }}
              >
                <label className="grid gap-2">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <MessageSquareText aria-hidden="true" className="size-4" /> Observação deste
                    plantão
                  </span>
                  <textarea
                    className="min-h-24 rounded-md border border-border bg-bg px-3 py-2"
                    maxLength={1000}
                    placeholder="Consulta, viagem, mudança de rotina ou instrução importante"
                    value={observacao}
                    onChange={(event) => setObservacao(event.target.value)}
                  />
                </label>
                <Button disabled={observacaoMutation.isPending} variant="outline">
                  Salvar observação
                </Button>
              </form>
            )}
          </div>
        )}

        {modo === 'familiar' && (
          <form
            className="mt-5 grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              familiarMutation.mutate();
            }}
          >
            <div>
              <h3 className="font-semibold">Adicionar familiar</h3>
              <p className="mt-1 text-sm text-text-muted">
                Não gera cobrança, pagamento, split ou repasse.
              </p>
            </div>
            <label className="grid gap-2">
              <span className="text-sm font-medium">Nome</span>
              <input
                className="min-h-11 rounded-md border border-border bg-bg px-3"
                required
                value={familiar.nome}
                onChange={(event) =>
                  setFamiliar((atual) => ({ ...atual, nome: event.target.value }))
                }
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">Parentesco ou vínculo</span>
              <input
                className="min-h-11 rounded-md border border-border bg-bg px-3"
                required
                value={familiar.vinculo}
                onChange={(event) =>
                  setFamiliar((atual) => ({ ...atual, vinculo: event.target.value }))
                }
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">Telefone</span>
              <input
                className="min-h-11 rounded-md border border-border bg-bg px-3"
                required
                value={familiar.telefone}
                onChange={(event) =>
                  setFamiliar((atual) => ({ ...atual, telefone: event.target.value }))
                }
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">Observação opcional</span>
              <textarea
                className="min-h-20 rounded-md border border-border bg-bg px-3 py-2"
                value={familiar.observacao}
                onChange={(event) =>
                  setFamiliar((atual) => ({ ...atual, observacao: event.target.value }))
                }
              />
            </label>
            <div className="flex gap-2">
              <Button disabled={familiarMutation.isPending}>Adicionar familiar</Button>
              <Button variant="ghost" type="button" onClick={() => setModo('acoes')}>
                Voltar
              </Button>
            </div>
          </form>
        )}

        {modo === 'desativar' && (
          <form
            className="mt-5 grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              desativarMutation.mutate();
            }}
          >
            <div>
              <h3 className="font-semibold">Desativar somente este plantão</h3>
              <p className="mt-1 text-sm text-text-muted">
                Os demais horários da escala não serão alterados.
              </p>
            </div>
            <label className="grid gap-2">
              <span className="text-sm font-medium">Motivo</span>
              <textarea
                className="min-h-24 rounded-md border border-border bg-bg px-3 py-2"
                minLength={3}
                placeholder="Ex.: Paciente internada"
                required
                value={motivo}
                onChange={(event) => setMotivo(event.target.value)}
              />
            </label>
            <div className="flex gap-2">
              <Button disabled={desativarMutation.isPending} variant="danger">
                Desativar plantão
              </Button>
              <Button variant="ghost" type="button" onClick={() => setModo('acoes')}>
                Voltar
              </Button>
            </div>
          </form>
        )}
        {modo === 'horario' && (
          <form
            className="mt-5 grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              horarioMutation.mutate();
            }}
          >
            <div>
              <h3 className="font-semibold">Editar somente este horário</h3>
              <p className="mt-1 text-sm text-text-muted">
                Os demais plantões da escala permanecem iguais.
              </p>
            </div>
            <label className="grid gap-2">
              <span className="text-sm font-medium">Início</span>
              <input
                className="min-h-11 rounded-md border border-border bg-bg px-3"
                required
                type="datetime-local"
                value={horario.inicio}
                onChange={(event) =>
                  setHorario((atual) => ({ ...atual, inicio: event.target.value }))
                }
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">Fim</span>
              <input
                className="min-h-11 rounded-md border border-border bg-bg px-3"
                required
                type="datetime-local"
                value={horario.fim}
                onChange={(event) => setHorario((atual) => ({ ...atual, fim: event.target.value }))}
              />
            </label>
            <div className="flex gap-2">
              <Button disabled={horarioMutation.isPending}>Salvar novo horário</Button>
              <Button variant="ghost" type="button" onClick={() => setModo('acoes')}>
                Voltar
              </Button>
            </div>
          </form>
        )}
        {error && (
          <p
            className="mt-4 rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            role="alert"
          >
            {error}
          </p>
        )}
      </section>
    </div>,
    document.body,
  );
}
