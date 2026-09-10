import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, HandHeart, X } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import { PlantaoPresenceSection } from '@/modules/presenca/PlantaoPresenceSection';
import {
  aceitarConvitePlantao,
  aceitarNegociacaoPlantao,
  buscarPlantao,
  cancelarPlantao,
  listarInteressadosPlantao,
  listarNegociacoesPlantao,
  manifestarInteresse,
  negociarPlantao,
  recusarConvitePlantao,
  recusarNegociacaoPlantao,
  selecionarProfissionalPlantao,
} from './plantao-api';
import { PlantaoNegotiation } from './PlantaoNegotiation';
import { PlantaoFooterActions } from './PlantaoFooterActions';
import { PlantaoSchedulingSections } from './PlantaoSchedulingSections';
import {
  formatDateTime,
  modoEscalaLabel,
  statusPlantaoLabel,
  tipoSolicitacaoLabel,
} from './plantao-format';
import { PlantaoFinancialValues } from './PlantaoFinancialValues';
import { PlantaoInterestStatus } from './PlantaoInterestStatus';

// eslint-disable-next-line complexity
export function PlantaoDetailPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [mensagem, setMensagem] = useState('');
  const plantaoQuery = useQuery({
    queryKey: ['plantoes', id],
    queryFn: () => buscarPlantao(id!),
    enabled: Boolean(id),
  });
  const interessadosQuery = useQuery({
    queryKey: ['plantoes', id, 'interessados'],
    queryFn: () => listarInteressadosPlantao(id!),
    enabled: Boolean(id && usuario?.tipo === 'familia'),
  });
  const negociacoesQuery = useQuery({
    queryKey: ['plantoes', id, 'negociacoes'],
    queryFn: () => listarNegociacoesPlantao(id!),
    enabled: Boolean(
      id &&
      plantaoQuery.data?.profissionalId &&
      (usuario?.tipo === 'familia' || plantaoQuery.data.profissionalId === usuario?.id),
    ),
  });
  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['plantoes'] });
  };
  const interesseMutation = useMutation({
    mutationFn: () => manifestarInteresse(id!, { mensagem }),
    onSuccess: async () => {
      setMensagem('');
      await invalidate();
    },
  });
  const selecionarMutation = useMutation({
    mutationFn: (profissionalId: string) => selecionarProfissionalPlantao(id!, profissionalId),
    onSuccess: invalidate,
  });
  const cancelarMutation = useMutation({
    mutationFn: () => cancelarPlantao(id!),
    onSuccess: invalidate,
  });
  const aceitarConviteMutation = useMutation({
    mutationFn: () => aceitarConvitePlantao(id!),
    onSuccess: invalidate,
  });
  const recusarConviteMutation = useMutation({
    mutationFn: () => recusarConvitePlantao(id!),
    onSuccess: invalidate,
  });
  const negociarMutation = useMutation({
    mutationFn: (input: { valorProposto: number; observacoes: string }) =>
      negociarPlantao(id!, input),
    onSuccess: invalidate,
  });
  const aceitarNegociacaoMutation = useMutation({
    mutationFn: (negociacaoId: string) => aceitarNegociacaoPlantao(id!, negociacaoId),
    onSuccess: invalidate,
  });
  const recusarNegociacaoMutation = useMutation({
    mutationFn: (negociacaoId: string) => recusarNegociacaoPlantao(id!, negociacaoId),
    onSuccess: invalidate,
  });

  if (!usuario) return <Navigate replace to="/login" />;
  if (!id) return <Navigate replace to="/plantoes" />;

  const plantao = plantaoQuery.data;
  const error = plantaoQuery.error
    ? getApiErrorMessage(plantaoQuery.error, 'Nao foi possivel carregar o plantao.')
    : undefined;
  const actionError =
    interesseMutation.error ||
    selecionarMutation.error ||
    cancelarMutation.error ||
    aceitarConviteMutation.error ||
    recusarConviteMutation.error ||
    negociarMutation.error ||
    aceitarNegociacaoMutation.error ||
    recusarNegociacaoMutation.error
      ? getApiErrorMessage(
          interesseMutation.error ||
            selecionarMutation.error ||
            cancelarMutation.error ||
            aceitarConviteMutation.error ||
            recusarConviteMutation.error ||
            negociarMutation.error ||
            aceitarNegociacaoMutation.error ||
            recusarNegociacaoMutation.error,
          'Nao foi possivel executar a acao.',
        )
      : undefined;
  const canManifest =
    usuario.tipo !== 'familia' &&
    plantao?.tipoSolicitacao === 'demanda_aberta' &&
    ['vago', 'interesse_manifestado'].includes(plantao.status) &&
    !plantao.interesseUsuarioStatus;
  const canCancel =
    usuario.tipo === 'familia' &&
    plantao &&
    !['em_andamento', 'finalizado', 'cancelado', 'recusado', 'expirado'].includes(plantao.status);
  const canRespondInvite =
    usuario.tipo !== 'familia' &&
    plantao?.tipoSolicitacao === 'convite_direto' &&
    plantao.profissionalId === usuario.id &&
    plantao.status === 'convite_enviado';

  return (
    <div className="grid gap-6">
      <header className="border-b border-border pb-5">
        <p className="text-sm font-medium uppercase text-primary">Plantao</p>
        <h2 className="mt-2 text-3xl font-semibold leading-tight">
          {plantao?.pacienteNome ?? 'Detalhe do plantao'}
        </h2>
        {plantao && (
          <p className="mt-2 text-text-muted">
            {statusPlantaoLabel[plantao.status]} · {tipoSolicitacaoLabel[plantao.tipoSolicitacao]}
          </p>
        )}
      </header>
      {plantaoQuery.isLoading && <p className="text-text-muted">Carregando plantao...</p>}
      {error && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {error}
        </p>
      )}
      {plantao && (
        <>
          <section className="grid gap-4 border-y border-border py-5 md:grid-cols-3">
            <div>
              <p className="text-sm text-text-muted">Periodo</p>
              <p className="mt-1 font-medium">{formatDateTime(plantao.inicio)}</p>
              <p className="text-sm text-text-muted">ate {formatDateTime(plantao.fim)}</p>
            </div>
            <PlantaoFinancialValues plantao={plantao} />
            <div>
              <p className="text-sm text-text-muted">Escala</p>
              <p className="mt-1 font-medium">{modoEscalaLabel[plantao.modoEscala]}</p>
              <p className="text-sm text-text-muted">{plantao.duracaoHoras}h</p>
            </div>
          </section>
          {plantao.alertaTrabalhista && (
            <section className="flex items-start gap-3 rounded-md border border-warning/30 bg-warning/10 p-4">
              <AlertTriangle aria-hidden="true" className="mt-0.5 size-5 text-warning" />
              <div>
                <h3 className="font-semibold">Alerta trabalhista registrado</h3>
                <p className="mt-1 text-sm text-text-muted">
                  Este plantao ultrapassa 12h e exige aceite de ciencia da familia.
                </p>
              </div>
            </section>
          )}
          <section className="grid gap-3">
            <h3 className="font-semibold">Profissional</h3>
            <p className="text-sm text-text-muted">
              {plantao.profissionalNome ?? 'Ainda sem profissional confirmado.'}
            </p>
          </section>
          <PlantaoPresenceSection plantao={plantao} usuario={usuario} />
          {plantao.profissionalId &&
            (usuario.tipo === 'familia' || plantao.profissionalId === usuario.id) && (
              <PlantaoSchedulingSections plantao={plantao} usuario={usuario} />
            )}
          {canManifest && (
            <section className="grid gap-3 border-y border-border py-5">
              <h3 className="font-semibold">Manifestar interesse</h3>
              <label className="text-sm font-medium" htmlFor="mensagem-interesse">
                Mensagem para a família (opcional)
              </label>
              <textarea
                id="mensagem-interesse"
                className="min-h-24 rounded-md border border-border bg-bg p-3"
                maxLength={1000}
                placeholder="Mensagem opcional para a familia"
                value={mensagem}
                onChange={(event) => setMensagem(event.target.value)}
              />
              <Button
                disabled={interesseMutation.isPending}
                onClick={() => interesseMutation.mutate()}
              >
                <HandHeart aria-hidden="true" className="size-4" />
                Tenho interesse
              </Button>
            </section>
          )}
          {usuario.tipo !== 'familia' && (
            <PlantaoInterestStatus status={plantao.interesseUsuarioStatus} />
          )}
          {canRespondInvite && (
            <section className="grid gap-3 border-y border-border py-5">
              <h3 className="font-semibold">Responder convite direto</h3>
              <p className="text-sm text-text-muted">
                Aceitar confirma o plantao. Recusar avisa a familia e encerra este convite.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button
                  disabled={aceitarConviteMutation.isPending || recusarConviteMutation.isPending}
                  onClick={() => aceitarConviteMutation.mutate()}
                >
                  <Check aria-hidden="true" className="size-4" />
                  Aceitar convite
                </Button>
                <Button
                  disabled={aceitarConviteMutation.isPending || recusarConviteMutation.isPending}
                  variant="outline"
                  onClick={() => recusarConviteMutation.mutate()}
                >
                  <X aria-hidden="true" className="size-4" />
                  Recusar convite
                </Button>
              </div>
            </section>
          )}
          {plantao.profissionalId &&
            (usuario.tipo === 'familia' || plantao.profissionalId === usuario.id) && (
              <PlantaoNegotiation
                isPending={
                  negociarMutation.isPending ||
                  aceitarNegociacaoMutation.isPending ||
                  recusarNegociacaoMutation.isPending
                }
                negociacoes={negociacoesQuery.data ?? []}
                onAceitar={(negociacaoId) => aceitarNegociacaoMutation.mutate(negociacaoId)}
                onPropor={(valorProposto, observacoes) =>
                  negociarMutation.mutate({ valorProposto, observacoes })
                }
                onRecusar={(negociacaoId) => recusarNegociacaoMutation.mutate(negociacaoId)}
                plantao={plantao}
                usuario={usuario}
              />
            )}
          {usuario.tipo === 'familia' && (
            <section className="grid gap-3 border-y border-border py-5">
              <h3 className="font-semibold">Interessados</h3>
              {interessadosQuery.isLoading && (
                <p className="text-sm text-text-muted">Carregando interessados...</p>
              )}
              {interessadosQuery.data?.length === 0 && (
                <p className="text-sm text-text-muted">Nenhum profissional manifestou interesse.</p>
              )}
              <div className="divide-y divide-border border-y border-border">
                {interessadosQuery.data?.map((interesse) => (
                  <article
                    className="grid gap-3 py-4 sm:grid-cols-[1fr_auto] sm:items-center"
                    key={interesse.id}
                  >
                    <div>
                      <h4 className="font-medium">
                        {interesse.profissionalNome ?? interesse.profissionalId}
                      </h4>
                      <p className="mt-1 text-sm text-text-muted">
                        {interesse.status} · {interesse.mensagem || 'Sem mensagem'}
                      </p>
                    </div>
                    <Button
                      disabled={selecionarMutation.isPending || interesse.status !== 'manifestado'}
                      variant="outline"
                      onClick={() => selecionarMutation.mutate(interesse.profissionalId)}
                    >
                      <Check aria-hidden="true" className="size-4" />
                      Selecionar
                    </Button>
                  </article>
                ))}
              </div>
            </section>
          )}
          {actionError && (
            <p
              className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
              role="alert"
            >
              {actionError}
            </p>
          )}
          <PlantaoFooterActions
            canCancel={Boolean(canCancel)}
            isCancelling={cancelarMutation.isPending}
            plantao={plantao}
            usuario={usuario}
            onCancel={() => cancelarMutation.mutate()}
          />
        </>
      )}
    </div>
  );
}
