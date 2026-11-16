/* eslint-disable max-lines */
import {
  CriarEscalaAssistenciaBodySchema,
  type CriarEscalaAssistenciaBody,
  type PreviaEscalaAssistencia,
} from '@quero-cuidar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarRange, Clock3, Moon, Sun, UsersRound } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { listarPacientes } from '@/modules/pacientes/paciente-api';
import { useAuthStore } from '@/stores/auth-store';
import {
  atualizarEscalaAssistencia,
  buscarEscalaAssistencia,
  criarEscalaAssistencia,
  encerrarEscalaAssistencia,
  previsualizarEscalaAssistencia,
} from './calendario-api';
import { dataParam, somarDias } from './calendario-date';

const TIPOS: Array<{
  value: CriarEscalaAssistenciaBody['tipo'];
  label: string;
  descricao: string;
}> = [
  {
    value: 'doze_trinta_seis_diurna_um',
    label: '12x36 diurna · 1 profissional',
    descricao: 'Um espaço diurno em dias alternados.',
  },
  {
    value: 'doze_trinta_seis_diurna_dois',
    label: '12x36 diurna · 2 profissionais',
    descricao: 'Cobertura diurna diária para revezamento.',
  },
  {
    value: 'doze_trinta_seis_noturna_um',
    label: '12x36 noturna · 1 profissional',
    descricao: 'Um espaço noturno em dias alternados.',
  },
  {
    value: 'doze_trinta_seis_noturna_dois',
    label: '12x36 noturna · 2 profissionais',
    descricao: 'Cobertura noturna diária para revezamento.',
  },
  {
    value: 'vinte_quatro_horas',
    label: 'Cobertura 24 horas',
    descricao: 'Dois espaços diários separados: diurno e noturno.',
  },
  {
    value: 'oito_horas_dias_uteis',
    label: '8 horas · segunda a sexta',
    descricao: 'Um espaço em cada dia útil no horário escolhido.',
  },
  {
    value: 'customizada',
    label: 'Escala customizada',
    descricao: 'Escolha dias, horários e intervalo de recorrência.',
  },
];

const DIAS = [
  { value: 1, label: 'Seg' },
  { value: 2, label: 'Ter' },
  { value: 3, label: 'Qua' },
  { value: 4, label: 'Qui' },
  { value: 5, label: 'Sex' },
  { value: 6, label: 'Sáb' },
  { value: 0, label: 'Dom' },
];

function totalDias(inicio: string, fim: string) {
  const diferenca =
    new Date(`${fim}T12:00:00`).getTime() - new Date(`${inicio}T12:00:00`).getTime();
  return Math.max(1, Math.floor(diferenca / 86_400_000) + 1);
}

function estimarEspacos(form: CriarEscalaAssistenciaBody) {
  const dias = totalDias(form.dataInicio, form.dataFim ?? form.dataInicio);
  if (form.tipo === 'vinte_quatro_horas') return { ativos: dias * 2, folgas: 0 };
  if (form.tipo === 'doze_trinta_seis_diurna_um' || form.tipo === 'doze_trinta_seis_noturna_um') {
    return { ativos: Math.ceil(dias / 2), folgas: Math.floor(dias / 2) };
  }
  if (form.tipo === 'oito_horas_dias_uteis') {
    return { ativos: Math.ceil((dias * 5) / 7), folgas: 0 };
  }
  if (form.tipo === 'customizada') {
    return {
      ativos: Math.ceil((dias * form.diasSemana.length) / 7 / form.intervaloSemanas),
      folgas: 0,
    };
  }
  return { ativos: dias, folgas: 0 };
}

// A tela revela somente os campos pertinentes ao modelo selecionado.
// eslint-disable-next-line complexity
export function EscalaFormPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const { pacienteId = '', escalaId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const hoje = dataParam(new Date());
  const retornoData = /^\d{4}-\d{2}-\d{2}$/.test(searchParams.get('retornoData') ?? '')
    ? searchParams.get('retornoData')!
    : hoje;
  const pacientesQuery = useQuery({ queryKey: ['pacientes'], queryFn: listarPacientes });
  const escalaQuery = useQuery({
    queryKey: ['escala-assistencia', pacienteId, escalaId],
    queryFn: () => buscarEscalaAssistencia(pacienteId, escalaId!),
    enabled: Boolean(pacienteId && escalaId),
  });
  const paciente = pacientesQuery.data?.find((item) => item.id === pacienteId);
  const [form, setForm] = useState<CriarEscalaAssistenciaBody>({
    tipo: 'vinte_quatro_horas',
    dataInicio: hoje,
    dataFim: dataParam(somarDias(new Date(), 30)),
    horarioDiurnoInicio: '07:00',
    horarioDiurnoFim: '19:00',
    horarioNoturnoInicio: '19:00',
    horarioNoturnoFim: '07:00',
    horarioInicio: '08:00',
    horarioFim: '16:00',
    valorEstimado: 0,
    diasSemana: [1, 2, 3, 4, 5],
    intervaloSemanas: 1,
    escalasSubstituir: [],
  });
  const [validationError, setValidationError] = useState('');
  const [previaConfirmacao, setPreviaConfirmacao] = useState<PreviaEscalaAssistencia | null>(null);
  const mutation = useMutation({
    mutationFn: (input: CriarEscalaAssistenciaBody) =>
      escalaId
        ? atualizarEscalaAssistencia(pacienteId, escalaId, input)
        : criarEscalaAssistencia(pacienteId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['calendario', pacienteId],
        refetchType: 'none',
      });
      await queryClient.invalidateQueries({
        queryKey: ['escala-assistencia', pacienteId],
        refetchType: 'none',
      });
      navigate(`/pacientes/${pacienteId}/calendario?visao=mes&data=${form.dataInicio}`);
    },
  });
  const previaMutation = useMutation({
    mutationFn: (input: CriarEscalaAssistenciaBody) =>
      previsualizarEscalaAssistencia(pacienteId, input),
    onSuccess: (previa, input) => {
      if (previa.acao === 'criar') {
        mutation.mutate(input);
        return;
      }
      setPreviaConfirmacao(previa);
    },
  });
  const encerrarMutation = useMutation({
    mutationFn: () => encerrarEscalaAssistencia(pacienteId, escalaId!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['calendario', pacienteId] });
      await queryClient.invalidateQueries({ queryKey: ['escala-assistencia', pacienteId] });
      navigate(`/pacientes/${pacienteId}/calendario?visao=mes&data=${retornoData}`);
    },
  });
  const quantidade = useMemo(() => estimarEspacos(form), [form]);

  useEffect(() => {
    if (!escalaQuery.data) return;
    const configuracao = CriarEscalaAssistenciaBodySchema.safeParse(escalaQuery.data.configuracao);
    if (configuracao.success) setForm(configuracao.data);
  }, [escalaQuery.data]);

  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo !== 'familia') return <Navigate replace to="/painel" />;

  function update<K extends keyof CriarEscalaAssistenciaBody>(
    key: K,
    value: CriarEscalaAssistenciaBody[K],
  ) {
    setPreviaConfirmacao(null);
    setForm((current) => ({ ...current, [key]: value }));
  }

  function toggleDia(dia: number) {
    update(
      'diasSemana',
      form.diasSemana.includes(dia)
        ? form.diasSemana.filter((item) => item !== dia)
        : [...form.diasSemana, dia],
    );
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = CriarEscalaAssistenciaBodySchema.safeParse(form);
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Revise a configuração da escala.');
      return;
    }
    if (
      escalaId &&
      !window.confirm(
        `Editar esta escala atualizará os blocos futuros da sequência. Plantões já concluídos serão preservados; vagas e convites pendentes poderão ser substituídos. Somente profissionais confirmados impedem a alteração direta. Deseja continuar?`,
      )
    ) {
      return;
    }
    setValidationError('');
    setPreviaConfirmacao(null);
    if (escalaId) mutation.mutate(parsed.data);
    else previaMutation.mutate(parsed.data);
  }

  function confirmarPrevia() {
    if (!previaConfirmacao?.podeConfirmar) return;
    mutation.mutate({
      ...form,
      escalasSubstituir:
        previaConfirmacao.acao === 'substituir_por_24h'
          ? previaConfirmacao.escalasImpactadas.map((escala) => escala.id)
          : [],
      combinarComEscalaId:
        previaConfirmacao.acao === 'combinar_12x36'
          ? (previaConfirmacao.escalaComplementarId ?? undefined)
          : undefined,
    });
  }

  function encerrarEscala() {
    if (!escalaId) return;
    if (
      window.confirm(
        'Encerrar esta escala removerá os espaços futuros ainda sem contratação e preservará todo o histórico. Deseja continuar?',
      )
    ) {
      encerrarMutation.mutate();
    }
  }

  const error =
    validationError ||
    (mutation.error
      ? getApiErrorMessage(mutation.error, 'Não foi possível configurar a escala.')
      : previaMutation.error
        ? getApiErrorMessage(previaMutation.error, 'Não foi possível gerar a prévia da escala.')
        : encerrarMutation.error
          ? getApiErrorMessage(encerrarMutation.error, 'Não foi possível encerrar a escala.')
          : escalaQuery.error
            ? getApiErrorMessage(escalaQuery.error, 'Não foi possível carregar a escala.')
            : '');
  const mostraDiurno = [
    'doze_trinta_seis_diurna_um',
    'doze_trinta_seis_diurna_dois',
    'vinte_quatro_horas',
  ].includes(form.tipo);
  const mostraNoturno = [
    'doze_trinta_seis_noturna_um',
    'doze_trinta_seis_noturna_dois',
    'vinte_quatro_horas',
  ].includes(form.tipo);
  const mostraHorarioLivre = ['oito_horas_dias_uteis', 'customizada'].includes(form.tipo);
  const escalaAlternada = ['doze_trinta_seis_diurna_um', 'doze_trinta_seis_noturna_um'].includes(
    form.tipo,
  );

  return (
    <div className="grid gap-6">
      <header className="border-b border-border pb-5">
        <p className="text-sm font-medium uppercase text-primary">Planejamento da assistência</p>
        <h2 className="mt-2 text-3xl font-semibold">
          {escalaId ? 'Editar escala' : 'Configurar escala'}
        </h2>
        <p className="mt-2 text-text-muted">
          {paciente
            ? `Defina quando ${paciente.nomeCompleto} precisa de cobertura.`
            : 'Defina os horários em que a pessoa assistida precisa de cobertura.'}
        </p>
      </header>

      <form className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]" onSubmit={submit}>
        <div className="grid gap-6">
          <fieldset className="grid gap-3">
            <legend className="font-semibold">Modelo da escala</legend>
            <div className="grid gap-3 md:grid-cols-2">
              {TIPOS.map((tipo) => (
                <label
                  className={`cursor-pointer rounded-lg border p-4 transition ${
                    form.tipo === tipo.value
                      ? 'border-primary bg-primary-50 text-text'
                      : 'border-border bg-bg-elevated hover:border-primary/50'
                  }`}
                  key={tipo.value}
                >
                  <input
                    checked={form.tipo === tipo.value}
                    className="sr-only"
                    name="tipo-escala"
                    type="radio"
                    value={tipo.value}
                    onChange={() => update('tipo', tipo.value)}
                  />
                  <span className="block font-medium">{tipo.label}</span>
                  <span className="mt-1 block text-sm text-text-muted">{tipo.descricao}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <section className="grid gap-4 rounded-lg border border-border p-5">
            <h3 className="font-semibold">Período</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-2">
                <span className="text-sm font-medium">
                  {escalaAlternada ? 'Data do primeiro plantão' : 'Data de início'}
                </span>
                <input
                  className="min-h-11 rounded-md border border-border bg-bg px-3"
                  required
                  type="date"
                  value={form.dataInicio}
                  onChange={(event) => update('dataInicio', event.target.value)}
                />
                {escalaAlternada && (
                  <span className="text-xs text-text-muted">
                    Esta data será ativa; o dia seguinte será uma folga bloqueada, alternando até o
                    fim da escala.
                  </span>
                )}
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium">Data de término</span>
                <input
                  className="min-h-11 rounded-md border border-border bg-bg px-3"
                  type="date"
                  value={form.dataFim ?? ''}
                  onChange={(event) => update('dataFim', event.target.value || undefined)}
                />
              </label>
            </div>
          </section>

          <section className="grid gap-4 rounded-lg border border-border p-5">
            <h3 className="font-semibold">Horários</h3>
            {mostraDiurno && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-2">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <Sun aria-hidden="true" className="size-4 text-warning" /> Início diurno
                  </span>
                  <input
                    className="min-h-11 rounded-md border border-border bg-bg px-3"
                    type="time"
                    value={form.horarioDiurnoInicio}
                    onChange={(event) => update('horarioDiurnoInicio', event.target.value)}
                  />
                </label>
                <label className="grid gap-2">
                  <span className="text-sm font-medium">Fim diurno</span>
                  <input
                    className="min-h-11 rounded-md border border-border bg-bg px-3"
                    type="time"
                    value={form.horarioDiurnoFim}
                    onChange={(event) => update('horarioDiurnoFim', event.target.value)}
                  />
                </label>
              </div>
            )}
            {mostraNoturno && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-2">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <Moon aria-hidden="true" className="size-4 text-info" /> Início noturno
                  </span>
                  <input
                    className="min-h-11 rounded-md border border-border bg-bg px-3"
                    type="time"
                    value={form.horarioNoturnoInicio}
                    onChange={(event) => update('horarioNoturnoInicio', event.target.value)}
                  />
                </label>
                <label className="grid gap-2">
                  <span className="text-sm font-medium">Fim noturno</span>
                  <input
                    className="min-h-11 rounded-md border border-border bg-bg px-3"
                    type="time"
                    value={form.horarioNoturnoFim}
                    onChange={(event) => update('horarioNoturnoFim', event.target.value)}
                  />
                </label>
              </div>
            )}
            {mostraHorarioLivre && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-2">
                  <span className="text-sm font-medium">Horário inicial</span>
                  <input
                    className="min-h-11 rounded-md border border-border bg-bg px-3"
                    type="time"
                    value={form.horarioInicio}
                    onChange={(event) => update('horarioInicio', event.target.value)}
                  />
                </label>
                <label className="grid gap-2">
                  <span className="text-sm font-medium">Horário final</span>
                  <input
                    className="min-h-11 rounded-md border border-border bg-bg px-3"
                    type="time"
                    value={form.horarioFim}
                    onChange={(event) => update('horarioFim', event.target.value)}
                  />
                </label>
              </div>
            )}
          </section>

          {form.tipo === 'customizada' && (
            <section className="grid gap-4 rounded-lg border border-border p-5">
              <h3 className="font-semibold">Recorrência customizada</h3>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Dias da semana</legend>
                <div className="flex flex-wrap gap-2">
                  {DIAS.map((dia) => (
                    <label className="cursor-pointer" key={dia.value}>
                      <input
                        checked={form.diasSemana.includes(dia.value)}
                        className="peer sr-only"
                        type="checkbox"
                        onChange={() => toggleDia(dia.value)}
                      />
                      <span className="inline-flex min-h-10 min-w-12 items-center justify-center rounded-md border border-border px-3 text-sm peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground">
                        {dia.label}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="grid max-w-xs gap-2">
                <span className="text-sm font-medium">Repetir a cada</span>
                <select
                  className="min-h-11 rounded-md border border-border bg-bg px-3"
                  value={form.intervaloSemanas}
                  onChange={(event) => update('intervaloSemanas', Number(event.target.value))}
                >
                  <option value={1}>1 semana</option>
                  <option value={2}>2 semanas</option>
                  <option value={3}>3 semanas</option>
                  <option value={4}>4 semanas</option>
                </select>
              </label>
            </section>
          )}

          <label className="grid max-w-sm gap-2">
            <span className="text-sm font-medium">Valor estimado por espaço</span>
            <input
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              min="0"
              step="0.01"
              type="number"
              value={form.valorEstimado}
              onChange={(event) => update('valorEstimado', Number(event.target.value))}
            />
            <span className="text-xs text-text-muted">
              Serve para projeção. Familiar e espaço desativado não geram cobrança.
            </span>
          </label>
        </div>

        <aside className="h-fit rounded-lg border border-primary/30 bg-primary-50 p-5 xl:sticky xl:top-4">
          <CalendarRange aria-hidden="true" className="size-6 text-primary" />
          <h3 className="mt-3 text-lg font-semibold">Prévia da cobertura</h3>
          <dl className="mt-4 grid gap-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-text-muted">Plantões ativos</dt>
              <dd className="font-semibold">{quantidade.ativos}</dd>
            </div>
            {quantidade.folgas > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="text-text-muted">Folgas bloqueadas</dt>
                <dd className="font-semibold">{quantidade.folgas}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <dt className="text-text-muted">Período</dt>
              <dd className="text-right font-medium">
                {form.dataInicio}
                <br />a {form.dataFim || 'sem término'}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-text-muted">Cobertura inicial</dt>
              <dd className="text-right font-medium text-warning">
                {escalaAlternada ? 'Ativos vagos · folgas bloqueadas' : 'Vaga'}
              </dd>
            </div>
          </dl>
          <p className="mt-4 flex items-start gap-2 text-xs text-text-muted">
            <UsersRound aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Criar a escala não contrata ninguém. Cada espaço poderá receber profissional ou familiar
            depois.
          </p>
          {previaConfirmacao && (
            <section className="mt-4 grid gap-3 rounded-lg border border-warning/50 bg-warning/10 p-3">
              <div>
                <p className="text-sm font-semibold">
                  {previaConfirmacao.acao === 'substituir_por_24h'
                    ? 'Substituição por cobertura 24 horas'
                    : previaConfirmacao.acao === 'combinar_12x36'
                      ? 'Combinar alternâncias 12x36'
                      : 'Configuração bloqueada'}
                </p>
                <p className="mt-1 text-xs text-text-muted">{previaConfirmacao.mensagem}</p>
              </div>
              <dl className="grid gap-1 text-xs">
                <div className="flex justify-between gap-3">
                  <dt>Escalas afetadas</dt>
                  <dd className="font-semibold">{previaConfirmacao.escalasImpactadas.length}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Plantões contratados</dt>
                  <dd className="font-semibold">
                    {previaConfirmacao.quantidadePlantoesImpactados}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Nova previsão</dt>
                  <dd className="font-semibold">
                    {previaConfirmacao.quantidadeAtivos} blocos · R${' '}
                    {previaConfirmacao.valorPrevisto.toLocaleString('pt-BR', {
                      minimumFractionDigits: 2,
                    })}
                  </dd>
                </div>
              </dl>
              {previaConfirmacao.escalasImpactadas.map((escala) => (
                <div className="rounded border border-border bg-bg p-2 text-xs" key={escala.id}>
                  <p className="font-semibold">{escala.nome}</p>
                  <p className="mt-1 text-text-muted">
                    {escala.quantidadeEspacos} espaços futuros · {escala.quantidadePlantoes}{' '}
                    plantões
                  </p>
                  {escala.profissionais.map((profissional) => (
                    <p className="mt-1" key={profissional.id}>
                      {profissional.nome}: {profissional.quantidadePlantoes} plantão(ões)
                    </p>
                  ))}
                  {escala.plantaoIds.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {escala.plantaoIds.map((plantaoId) => (
                        <Link
                          className="font-semibold text-primary hover:underline"
                          key={plantaoId}
                          to={`/plantoes/${plantaoId}`}
                        >
                          Abrir plantão
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {previaConfirmacao.podeConfirmar ? (
                <Button disabled={mutation.isPending} type="button" onClick={confirmarPrevia}>
                  Confirmar operação
                </Button>
              ) : (
                <p className="text-xs font-semibold text-danger">
                  {previaConfirmacao.quantidadePlantoesImpactados > 0
                    ? 'Cancele os plantões pelos respectivos fluxos contratuais e gere uma nova prévia.'
                    : 'Esta configuração é incompatível com a cobertura ativa. Ajuste ou encerre a escala conflitante antes de continuar.'}
                </p>
              )}
            </section>
          )}
          {error && (
            <p
              className="mt-4 rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
              role="alert"
            >
              {error}
            </p>
          )}
          <div className="mt-5 grid gap-2">
            <Button disabled={mutation.isPending || previaMutation.isPending}>
              <Clock3 aria-hidden="true" className="size-4" />
              {mutation.isPending
                ? 'Salvando escala...'
                : previaMutation.isPending
                  ? 'Analisando impacto...'
                  : escalaId
                    ? 'Salvar nova sequência'
                    : 'Gerar escala no calendário'}
            </Button>
            <Button asChild variant="ghost">
              <Link to={`/pacientes/${pacienteId}/calendario?visao=mes&data=${retornoData}`}>
                Cancelar
              </Link>
            </Button>
            {escalaId && escalaQuery.data?.status === 'ativa' && (
              <Button
                disabled={encerrarMutation.isPending}
                type="button"
                variant="ghost"
                onClick={encerrarEscala}
              >
                {encerrarMutation.isPending ? 'Encerrando escala...' : 'Encerrar escala'}
              </Button>
            )}
          </div>
        </aside>
      </form>
    </div>
  );
}
