/* eslint-disable complexity */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';

import type {
  AtualizarProntuarioCompletoBody,
  DadosPediatricos,
  ProntuarioCompleto,
} from '@quero-cuidar/shared';
import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { MaterialConsumptionPanel } from '@/modules/materiais/MaterialConsumptionPanel';
import { useAuthStore } from '@/stores/auth-store';
import { PediatricFields, Tipo1Fields, Tipo2Fields, Tipo3Fields } from './ProntuarioFields';
import { atualizarProntuarioCompleto, buscarProntuarioCompleto } from './prontuarios-api';
import { baixarProntuarioPdf } from './prontuario-pdf';
import { ProntuarioAttachmentsPanel } from './ProntuarioAttachmentsPanel';

function payloadFrom(prontuario: ProntuarioCompleto): AtualizarProntuarioCompletoBody {
  const base = {
    descricaoCuidado: prontuario.descricaoCuidado,
    intercorrencias: prontuario.intercorrencias,
    tarefasExecutadas: prontuario.tarefasExecutadas,
    pediatrico: prontuario.pediatrico ?? undefined,
    respostasTemplate: prontuario.respostasTemplate ?? {},
  };
  if (prontuario.tipo === 'tipo1') return { ...base, tipo: 'tipo1', dados: prontuario.dados };
  if (prontuario.tipo === 'tipo2') return { ...base, tipo: 'tipo2', dados: prontuario.dados };
  return { ...base, tipo: 'tipo3', dados: prontuario.dados };
}

const typeNames = {
  tipo1: 'Tipo 1 · Companhia',
  tipo2: 'Tipo 2 · Atividades de vida diaria',
  tipo3: 'Tipo 3 · Cuidado intensivo',
};

export function ProntuarioPage() {
  const { id } = useParams();
  const usuario = useAuthStore((state) => state.usuario);
  const queryClient = useQueryClient();
  const [payload, setPayload] = useState<AtualizarProntuarioCompletoBody | null>(null);
  const [saved, setSaved] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<unknown>();
  const query = useQuery({
    queryKey: ['plantoes', id, 'prontuario'],
    queryFn: () => buscarProntuarioCompleto(id!),
    enabled: Boolean(id),
  });
  useEffect(() => {
    if (query.data && !payload) setPayload(payloadFrom(query.data));
  }, [payload, query.data]);
  const mutation = useMutation({
    mutationFn: (input: AtualizarProntuarioCompletoBody) => atualizarProntuarioCompleto(id!, input),
    onSuccess: async (data) => {
      setPayload(payloadFrom(data));
      setSaved(true);
      window.setTimeout(() => setSaved(false), 3000);
      await queryClient.invalidateQueries({ queryKey: ['plantoes', id, 'prontuario'] });
    },
  });

  if (!usuario) return <Navigate replace to="/login" />;
  if (!id) return <Navigate replace to="/plantoes" />;
  const somenteLeitura =
    query.data?.status === 'finalizado' ||
    query.data?.plantaoStatus !== 'em_andamento' ||
    usuario.id !== query.data?.profissionalId;
  const error = query.error || mutation.error || pdfError;
  const updateCommon = (patch: Partial<AtualizarProntuarioCompletoBody>) =>
    setPayload((current) =>
      current ? ({ ...current, ...patch } as AtualizarProntuarioCompletoBody) : current,
    );
  const updatePediatric = (pediatrico: DadosPediatricos) => updateCommon({ pediatrico });

  async function exportPdf() {
    if (!query.data) return;
    setPdfError(undefined);
    setExportingPdf(true);
    try {
      await baixarProntuarioPdf(query.data);
    } catch (caught) {
      setPdfError(caught);
    } finally {
      setExportingPdf(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      <header className="grid gap-2 border-b border-border pb-5">
        <Link className="text-sm font-medium text-primary hover:underline" to={`/plantoes/${id}`}>
          Voltar ao plantao
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm font-medium uppercase text-primary">Registro clinico</p>
          {query.data ? (
            <span
              className={`rounded-full px-2 py-1 text-xs font-medium ${query.data.completo ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'}`}
            >
              {query.data.completo ? 'Pronto para finalizar' : 'Rascunho incompleto'}
            </span>
          ) : null}
        </div>
        <h2 className="text-3xl font-semibold">Prontuario do plantao</h2>
        {query.data ? (
          <p className="text-text-muted">
            {query.data.pacienteNome ?? 'Cliente assistido'} · {typeNames[query.data.tipo]}
            {query.data.variacaoPediatrica ? ' · Pediatrico' : ''}
          </p>
        ) : null}
        <p className="text-sm text-text-muted">
          O profissional pode salvar durante o plantao. A assinatura com PIN acontece no check-out e
          bloqueia novas alteracoes.
        </p>
        {query.data ? (
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Button
              disabled={exportingPdf}
              type="button"
              variant="outline"
              onClick={() => void exportPdf()}
            >
              <Download aria-hidden="true" className="size-4" />
              {exportingPdf ? 'Gerando PDF...' : 'Baixar PDF'}
            </Button>
            <span className="text-xs text-text-muted">O PDF inclui a última versão salva.</span>
          </div>
        ) : null}
      </header>
      {query.isLoading ? <p className="text-text-muted">Carregando prontuario...</p> : null}
      {error ? (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {getApiErrorMessage(
            error,
            pdfError
              ? 'Não foi possível gerar o PDF do prontuário.'
              : 'Nao foi possivel acessar o prontuario.',
          )}
        </p>
      ) : null}
      {payload && query.data ? (
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate(payload);
          }}
        >
          <section className="grid gap-4 rounded-lg border border-border p-4">
            <h3 className="font-semibold">Resumo do cuidado</h3>
            <label className="grid gap-2">
              Descricao do cuidado realizado
              <textarea
                className="min-h-32 rounded-md border border-border bg-bg p-3"
                disabled={somenteLeitura}
                maxLength={5000}
                value={payload.descricaoCuidado}
                onChange={(event) => updateCommon({ descricaoCuidado: event.target.value })}
              />
            </label>
            <label className="grid gap-2">
              Intercorrencias
              <textarea
                className="min-h-24 rounded-md border border-border bg-bg p-3"
                disabled={somenteLeitura}
                maxLength={4000}
                placeholder="Se nao houve, deixe em branco."
                value={payload.intercorrencias}
                onChange={(event) => updateCommon({ intercorrencias: event.target.value })}
              />
            </label>
            <label className="flex items-center gap-3">
              <input
                checked={payload.tarefasExecutadas}
                disabled={somenteLeitura}
                type="checkbox"
                onChange={(event) => updateCommon({ tarefasExecutadas: event.target.checked })}
              />
              Confirmo que executei as tarefas combinadas para este plantao.
            </label>
          </section>
          {query.data.template ? (
            <section className="grid gap-4 rounded-lg border border-primary/30 bg-primary/5 p-4">
              <div>
                <h3 className="font-semibold">{query.data.template.nome}</h3>
                {query.data.template.orientacoesProfissional ? (
                  <p className="mt-1 whitespace-pre-wrap text-sm text-text-muted">
                    {query.data.template.orientacoesProfissional}
                  </p>
                ) : null}
              </div>
              {query.data.template.atividadesSugeridas.length ? (
                <div>
                  <h4 className="text-sm font-medium">Atividades sugeridas</h4>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                    {query.data.template.atividadesSugeridas.map((atividade) => (
                      <li key={atividade}>{atividade}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {query.data.template.camposAdicionais.map((campo) => (
                <label className="grid gap-2" key={campo.id}>
                  {campo.rotulo} {campo.obrigatorio ? <span className="text-danger">*</span> : null}
                  <textarea
                    className="min-h-20 rounded-md border border-border bg-bg p-3"
                    disabled={somenteLeitura}
                    maxLength={2000}
                    value={payload.respostasTemplate?.[campo.id] ?? ''}
                    onChange={(event) =>
                      updateCommon({
                        respostasTemplate: {
                          ...payload.respostasTemplate,
                          [campo.id]: event.target.value,
                        },
                      })
                    }
                  />
                </label>
              ))}
            </section>
          ) : null}
          {payload.tipo === 'tipo1' ? (
            <Tipo1Fields
              disabled={somenteLeitura}
              value={payload.dados}
              onChange={(dados) => setPayload({ ...payload, dados })}
            />
          ) : null}
          {payload.tipo === 'tipo2' ? (
            <Tipo2Fields
              disabled={somenteLeitura}
              value={payload.dados}
              onChange={(dados) => setPayload({ ...payload, dados })}
            />
          ) : null}
          {payload.tipo === 'tipo3' ? (
            <Tipo3Fields
              disabled={somenteLeitura}
              value={payload.dados}
              onChange={(dados) => setPayload({ ...payload, dados })}
            />
          ) : null}
          {query.data.variacaoPediatrica && payload.pediatrico ? (
            <PediatricFields
              disabled={somenteLeitura}
              value={payload.pediatrico}
              onChange={updatePediatric}
            />
          ) : null}
          {!somenteLeitura && query.data.plantaoStatus === 'em_andamento' ? (
            <MaterialConsumptionPanel pacienteId={query.data.pacienteId} plantaoId={id} />
          ) : null}
          {!somenteLeitura ? (
            <div className="sticky bottom-4 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-bg/95 p-3 shadow-lg backdrop-blur">
              <Button disabled={mutation.isPending} type="submit">
                <Save aria-hidden="true" className="size-4" />
                {mutation.isPending ? 'Salvando...' : 'Salvar rascunho'}
              </Button>
              {saved ? (
                <span className="flex items-center gap-2 text-sm text-success">
                  <CheckCircle2 className="size-4" />
                  Alteracoes salvas
                </span>
              ) : null}
              <span className="text-xs text-text-muted">
                Preencha os campos essenciais para liberar o check-out.
              </span>
            </div>
          ) : (
            <p className="rounded-md border border-border bg-surface p-3 text-sm">
              Prontuario disponivel somente para leitura.
            </p>
          )}
        </form>
      ) : null}
      {query.data ? (
        <ProntuarioAttachmentsPanel prontuarioId={query.data.id} somenteLeitura={somenteLeitura} />
      ) : null}
    </div>
  );
}
