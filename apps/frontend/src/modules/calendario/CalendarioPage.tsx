/* eslint-disable max-lines */
import type { EspacoEscalaCalendario, VisaoCalendario } from '@quero-cuidar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  EyeOff,
  Play,
  Power,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { listarPacientes } from '@/modules/pacientes/paciente-api';
import { useAuthStore } from '@/stores/auth-store';
import {
  ativarEscalaAssistencia,
  atualizarPreferenciaValoresCalendario,
  buscarCalendario,
  buscarPreferenciaValoresCalendario,
  encerrarEscalaAssistencia,
  excluirEscalaAssistencia,
} from './calendario-api';
import {
  dataLocal,
  dataParam,
  intervaloCalendario,
  moverPeriodo,
  periodoLabel,
} from './calendario-date';
import { formatarMoeda } from './calendario-format';
import { CalendarAgendaView } from './CalendarAgendaView';
import { CalendarMonthView } from './CalendarMonthView';
import { CalendarSummary } from './CalendarSummary';
import { CalendarSlotDialog } from './CalendarSlotDialog';
import { CalendarWeekView } from './CalendarWeekView';

const VISOES: Array<{ value: VisaoCalendario; label: string }> = [
  { value: 'mes', label: 'Mês' },
  { value: 'semana', label: 'Semana' },
  { value: 'dia', label: 'Dia' },
  { value: 'agenda', label: 'Agenda' },
];

function visaoValida(value: string | null): VisaoCalendario {
  return VISOES.some((item) => item.value === value) ? (value as VisaoCalendario) : 'mes';
}

// A central coordena paciente, período, visão e dados agregados sem manter regra de negócio local.
// eslint-disable-next-line complexity
export function CalendarioPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const { pacienteId: pacienteIdParam } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [espacoSelecionado, setEspacoSelecionado] = useState<EspacoEscalaCalendario | null>(null);
  const [espacosSelecionados, setEspacosSelecionados] = useState<Set<string>>(new Set());
  const pacientesQuery = useQuery({ queryKey: ['pacientes'], queryFn: listarPacientes });
  const preferenciaQuery = useQuery({
    queryKey: ['calendario-preferencia-valores'],
    queryFn: buscarPreferenciaValoresCalendario,
  });
  const preferenciaMutation = useMutation({
    mutationFn: atualizarPreferenciaValoresCalendario,
    onSuccess: (preferencia) =>
      queryClient.setQueryData(['calendario-preferencia-valores'], preferencia),
  });
  const visao = visaoValida(searchParams.get('visao'));
  const dataReferencia = dataLocal(searchParams.get('data'));
  const intervalo = useMemo(
    () => intervaloCalendario(dataReferencia, visao),
    [dataReferencia.getTime(), visao],
  );
  const pacientes = pacientesQuery.data ?? [];
  const pacienteSelecionado = pacientes.find((item) => item.id === pacienteIdParam);
  const pacienteId = pacienteSelecionado?.id;
  const calendarioQuery = useQuery({
    queryKey: [
      'calendario',
      pacienteId,
      intervalo.inicio.toISOString(),
      intervalo.fim.toISOString(),
      visao,
    ],
    queryFn: () =>
      buscarCalendario(pacienteId!, {
        inicio: intervalo.inicio.toISOString(),
        fim: intervalo.fim.toISOString(),
        visao,
      }),
    enabled: Boolean(pacienteId),
  });
  const escalaMutation = useMutation({
    mutationFn: async (acao: { tipo: 'ativar' | 'encerrar' | 'excluir'; escalaId: string }) => {
      if (!pacienteId) throw new Error('Pessoa assistida não selecionada.');
      if (acao.tipo === 'ativar') {
        return ativarEscalaAssistencia(pacienteId, acao.escalaId, {
          dataInicio: dataParam(dataReferencia),
        });
      }
      if (acao.tipo === 'encerrar') {
        return encerrarEscalaAssistencia(pacienteId, acao.escalaId);
      }
      return excluirEscalaAssistencia(pacienteId, acao.escalaId);
    },
    onSuccess: async () => {
      setEspacosSelecionados(new Set());
      await queryClient.invalidateQueries({ queryKey: ['calendario', pacienteId] });
      await queryClient.invalidateQueries({ queryKey: ['escala-assistencia', pacienteId] });
    },
  });

  useEffect(() => {
    if (pacientesQuery.isLoading || pacientes.length === 0 || pacienteSelecionado) return;
    const primeiro = pacientes[0];
    if (!primeiro) return;
    navigate(
      `/pacientes/${primeiro.id}/calendario?visao=${visao}&data=${dataParam(dataReferencia)}`,
      { replace: true },
    );
  }, [dataReferencia, navigate, pacienteSelecionado, pacientes, pacientesQuery.isLoading, visao]);

  useEffect(() => {
    setEspacosSelecionados(new Set());
  }, [pacienteId, intervalo.inicio.getTime(), intervalo.fim.getTime()]);

  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo !== 'familia') return <Navigate replace to="/plantoes" />;

  function navegar(paciente: string, novaVisao = visao, novaData = dataReferencia) {
    navigate(`/pacientes/${paciente}/calendario?visao=${novaVisao}&data=${dataParam(novaData)}`);
  }

  function ativarEscala(escalaId: string) {
    const inicio = dataParam(dataReferencia);
    if (
      window.confirm(
        `Esta escala será ativada a partir de ${inicio}. Ela será a única vigente no período e seus plantões serão gerados no calendário. Deseja continuar?`,
      )
    ) {
      escalaMutation.mutate({ tipo: 'ativar', escalaId });
    }
  }

  function encerrarEscala(escalaId: string) {
    if (
      window.confirm(
        'Encerrar esta escala removerá os espaços futuros sem contratação e manterá o histórico. Deseja continuar?',
      )
    ) {
      escalaMutation.mutate({ tipo: 'encerrar', escalaId });
    }
  }

  function excluirEscala(escalaId: string) {
    if (
      window.confirm(
        'Excluir esta escala é definitivo. A configuração e seus espaços serão apagados; plantões contratuais existentes serão preservados separadamente. Deseja excluir?',
      )
    ) {
      escalaMutation.mutate({ tipo: 'excluir', escalaId });
    }
  }

  const error = escalaMutation.error
    ? getApiErrorMessage(escalaMutation.error, 'Não foi possível alterar a escala.')
    : calendarioQuery.error
      ? getApiErrorMessage(calendarioQuery.error, 'Não foi possível carregar o calendário.')
      : pacientesQuery.error
        ? getApiErrorMessage(pacientesQuery.error, 'Não foi possível carregar os assistidos.')
        : undefined;
  const calendario = calendarioQuery.data;
  const escalasAtivas = calendario?.escalas.filter((escala) => escala.status === 'ativa') ?? [];
  const escalasEncerradas =
    calendario?.escalas.filter((escala) => escala.status === 'encerrada') ?? [];
  const mostrarValor = preferenciaQuery.data?.exibirValores === 'sempre';
  const selecionados =
    calendario?.espacos.filter((espaco) => espacosSelecionados.has(espaco.id)) ?? [];
  const totalSelecionado = selecionados.reduce((total, espaco) => total + espaco.valorPrevisto, 0);
  const horasSelecionadas = selecionados.reduce((total, espaco) => total + espaco.duracaoHoras, 0);

  function alternarSelecao(espaco: EspacoEscalaCalendario) {
    setEspacosSelecionados((atuais) => {
      const proximos = new Set(atuais);
      if (proximos.has(espaco.id)) proximos.delete(espaco.id);
      else proximos.add(espaco.id);
      return proximos;
    });
  }

  function removerSelecaoAtualizada(espacoId: string) {
    setEspacosSelecionados((atuais) => {
      if (!atuais.has(espacoId)) return atuais;
      const proximos = new Set(atuais);
      proximos.delete(espacoId);
      return proximos;
    });
  }

  if (pacientesQuery.isLoading) return <p className="text-text-muted">Carregando assistidos...</p>;
  if (pacientes.length === 0) {
    return (
      <section className="grid justify-items-start gap-4 rounded-lg border border-dashed border-border p-8">
        <UserRound aria-hidden="true" className="size-8 text-primary" />
        <div>
          <h2 className="text-2xl font-semibold">Cadastre uma pessoa assistida</h2>
          <p className="mt-2 text-text-muted">
            O calendário é organizado separadamente para cada pessoa que recebe assistência.
          </p>
        </div>
        <Button asChild>
          <Link to="/pacientes/novo">Cadastrar pessoa</Link>
        </Button>
      </section>
    );
  }

  return (
    <div className="grid gap-6">
      <header className="grid gap-5 border-b border-border pb-5 xl:grid-cols-[1fr_auto] xl:items-end">
        <div>
          <p className="text-sm font-medium uppercase text-primary">Centro operacional</p>
          <h2 className="mt-2 text-3xl font-semibold leading-tight">
            {pacienteSelecionado
              ? `Calendário de ${pacienteSelecionado.nomeCompleto}`
              : 'Central de gestão da assistência'}
          </h2>
          <p className="mt-2 max-w-3xl text-text-muted">
            Organize escalas, acompanhe plantões e visualize os custos da assistência em um único
            lugar.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {pacienteId && (
            <Button asChild>
              <Link
                to={`/pacientes/${pacienteId}/escalas/nova?retornoData=${dataParam(dataReferencia)}`}
              >
                <CalendarRange aria-hidden="true" className="size-4" />
                Configurar escala
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/plantoes">
              <ClipboardList aria-hidden="true" className="size-4" />
              Lista de plantões
            </Link>
          </Button>
        </div>
      </header>

      <section className="grid gap-4 rounded-lg border border-border bg-bg-elevated p-4 lg:grid-cols-[minmax(14rem,1fr)_auto] lg:items-end">
        <label className="grid gap-1.5">
          <span className="text-sm font-medium">Pessoa assistida</span>
          <select
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            value={pacienteId ?? ''}
            onChange={(event) => navegar(event.target.value)}
          >
            {pacientes.map((paciente) => (
              <option key={paciente.id} value={paciente.id}>
                {paciente.nomeCompleto}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Visualização do calendário">
          {VISOES.map((item) => (
            <Button
              aria-pressed={visao === item.value}
              key={item.value}
              size="sm"
              variant={visao === item.value ? 'default' : 'ghost'}
              onClick={() => pacienteId && navegar(pacienteId, item.value)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </section>

      {visao !== 'mes' && (
        <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1">
            <Button
              aria-label="Período anterior"
              size="sm"
              variant="outline"
              onClick={() =>
                pacienteId && navegar(pacienteId, visao, moverPeriodo(dataReferencia, visao, -1))
              }
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => pacienteId && navegar(pacienteId, visao, new Date())}
            >
              Hoje
            </Button>
            <Button
              aria-label="Próximo período"
              size="sm"
              variant="outline"
              onClick={() =>
                pacienteId && navegar(pacienteId, visao, moverPeriodo(dataReferencia, visao, 1))
              }
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
          <h3 className="text-xl font-semibold capitalize">
            {periodoLabel(dataReferencia, visao)}
          </h3>
        </section>
      )}

      {error && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {error}
        </p>
      )}
      {calendarioQuery.isLoading && <p className="text-text-muted">Montando calendário...</p>}

      {calendario && (
        <>
          <CalendarSummary resumo={calendario.resumo} />
          <section className="flex flex-col gap-3 rounded-lg border border-border bg-bg-elevated p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">Valores nos blocos</p>
              <p className="mt-1 text-xs text-text-muted">
                {mostrarValor
                  ? 'Os valores estão visíveis diretamente no calendário.'
                  : 'Passe o mouse, use o foco ou toque no cifrão para consultar o valor.'}
              </p>
            </div>
            <Button
              disabled={preferenciaMutation.isPending}
              size="sm"
              variant="outline"
              onClick={() =>
                preferenciaMutation.mutate({
                  exibirValores: mostrarValor ? 'sob_demanda' : 'sempre',
                })
              }
            >
              {mostrarValor ? (
                <EyeOff aria-hidden="true" className="size-4" />
              ) : (
                <Eye aria-hidden="true" className="size-4" />
              )}
              {mostrarValor ? 'Ocultar valores' : 'Mostrar valores'}
            </Button>
          </section>
          {selecionados.length > 0 && (
            <section
              aria-live="polite"
              className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary bg-bg-elevated p-4 shadow-lg"
            >
              <div>
                <p className="font-semibold">{selecionados.length} bloco(s) selecionado(s)</p>
                <p className="mt-1 text-sm text-text-muted">
                  {formatarMoeda(totalSelecionado)} · {horasSelecionadas.toLocaleString('pt-BR')}h
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setEspacosSelecionados(new Set())}>
                <X aria-hidden="true" className="size-4" /> Limpar seleção
              </Button>
            </section>
          )}
          <section className="grid gap-3 rounded-lg border border-border bg-bg-elevated p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium uppercase text-primary">Escala planejada</p>
                <h3 className="mt-1 font-semibold">
                  {escalasAtivas.length > 0
                    ? `${escalasAtivas.length} escala(s) ativa(s)`
                    : 'Nenhuma escala ativa'}
                </h3>
              </div>
              {pacienteId && (
                <Button asChild size="sm" variant="outline">
                  <Link
                    to={`/pacientes/${pacienteId}/escalas/nova?retornoData=${dataParam(dataReferencia)}`}
                  >
                    Nova configuração
                  </Link>
                </Button>
              )}
            </div>
            {escalasAtivas.length > 0 ? (
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {escalasAtivas.map((escala) => (
                  <article
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-bg px-3 py-2 text-xs"
                    key={escala.id}
                  >
                    <span>{escala.nome} · Ativa</span>
                    <div className="flex shrink-0 items-center gap-1">
                      <Link
                        className="font-semibold text-primary hover:underline"
                        to={`/pacientes/${pacienteId}/escalas/${escala.id}/editar?retornoData=${dataParam(dataReferencia)}`}
                      >
                        Editar escala
                      </Link>
                      <Button
                        aria-label={`Encerrar ${escala.nome}`}
                        disabled={escalaMutation.isPending}
                        size="sm"
                        type="button"
                        variant="ghost"
                        onClick={() => encerrarEscala(escala.id)}
                      >
                        <Power aria-hidden="true" className="size-3.5" />
                        Encerrar
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="text-sm text-text-muted">
                Configure uma nova escala para gerar os espaços futuros de cobertura. O histórico
                anterior permanece preservado abaixo.
              </p>
            )}
            {escalasEncerradas.length > 0 && (
              <details className="rounded-lg border border-border bg-bg px-3 py-2 text-sm">
                <summary className="cursor-pointer font-semibold text-text-muted">
                  Histórico de escalas ({escalasEncerradas.length} encerrada(s))
                </summary>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {escalasEncerradas.map((escala) => (
                    <article
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-bg-elevated px-3 py-2 text-xs"
                      key={escala.id}
                    >
                      <span>{escala.nome} · Encerrada</span>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          aria-label={`Ativar ${escala.nome}`}
                          disabled={escalaMutation.isPending}
                          size="sm"
                          type="button"
                          variant="ghost"
                          onClick={() => ativarEscala(escala.id)}
                        >
                          <Play aria-hidden="true" className="size-3.5" />
                          Ativar
                        </Button>
                        <Button
                          aria-label={`Excluir ${escala.nome}`}
                          disabled={escalaMutation.isPending}
                          size="sm"
                          type="button"
                          variant="ghost"
                          onClick={() => excluirEscala(escala.id)}
                        >
                          <Trash2 aria-hidden="true" className="size-3.5" />
                          Excluir
                        </Button>
                      </div>
                    </article>
                  ))}
                </div>
              </details>
            )}
          </section>

          {visao === 'mes' && (
            <>
              <div className="hidden md:block">
                <CalendarMonthView
                  dataReferencia={dataReferencia}
                  espacos={calendario.espacos}
                  fusoHorario={calendario.fusoHorario}
                  titulo={periodoLabel(dataReferencia, visao).replace(' de ', ' ')}
                  mostrarValor={mostrarValor}
                  selecionados={espacosSelecionados}
                  onAnterior={() =>
                    pacienteId &&
                    navegar(pacienteId, visao, moverPeriodo(dataReferencia, visao, -1))
                  }
                  onHoje={() => pacienteId && navegar(pacienteId, visao, new Date())}
                  onProximo={() =>
                    pacienteId && navegar(pacienteId, visao, moverPeriodo(dataReferencia, visao, 1))
                  }
                  onToggleSelection={alternarSelecao}
                  onSelect={setEspacoSelecionado}
                />
              </div>
              <div className="md:hidden">
                <CalendarAgendaView
                  fim={intervalo.fim}
                  inicio={intervalo.inicio}
                  espacos={calendario.espacos}
                  fusoHorario={calendario.fusoHorario}
                  mostrarValor={mostrarValor}
                  selecionados={espacosSelecionados}
                  onToggleSelection={alternarSelecao}
                  onSelect={setEspacoSelecionado}
                />
              </div>
            </>
          )}
          {visao === 'semana' && (
            <>
              <div className="hidden lg:block">
                <CalendarWeekView
                  espacos={calendario.espacos}
                  fusoHorario={calendario.fusoHorario}
                  inicio={intervalo.inicio}
                  mostrarValor={mostrarValor}
                  selecionados={espacosSelecionados}
                  onToggleSelection={alternarSelecao}
                  onSelect={setEspacoSelecionado}
                />
              </div>
              <div className="lg:hidden">
                <CalendarAgendaView
                  fim={intervalo.fim}
                  inicio={intervalo.inicio}
                  espacos={calendario.espacos}
                  fusoHorario={calendario.fusoHorario}
                  mostrarValor={mostrarValor}
                  selecionados={espacosSelecionados}
                  onToggleSelection={alternarSelecao}
                  onSelect={setEspacoSelecionado}
                />
              </div>
            </>
          )}
          {(visao === 'dia' || visao === 'agenda') && (
            <CalendarAgendaView
              fim={intervalo.fim}
              inicio={intervalo.inicio}
              espacos={calendario.espacos}
              fusoHorario={calendario.fusoHorario}
              mostrarValor={mostrarValor}
              selecionados={espacosSelecionados}
              onToggleSelection={alternarSelecao}
              onSelect={setEspacoSelecionado}
            />
          )}

          {calendario.resumo.porProfissional.length > 0 && (
            <section className="grid gap-3 border-t border-border pt-5">
              <div>
                <p className="text-sm font-medium uppercase text-primary">Distribuição</p>
                <h3 className="mt-1 text-xl font-semibold">Previsão por profissional</h3>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {calendario.resumo.porProfissional.map((item) => (
                  <article
                    className="rounded-lg border border-border p-4"
                    key={item.profissionalId}
                  >
                    <p className="font-medium">{item.nome}</p>
                    <p className="mt-1 text-sm text-text-muted">
                      {item.quantidadePlantoes} plantões · {item.totalHoras.toLocaleString('pt-BR')}
                      h
                    </p>
                    <p className="mt-2 font-semibold text-primary">
                      {formatarMoeda(item.valorPrevisto)}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}
        </>
      )}
      {espacoSelecionado && (
        <CalendarSlotDialog
          espaco={espacoSelecionado}
          key={espacoSelecionado.id}
          onClose={() => setEspacoSelecionado(null)}
          onUpdated={removerSelecaoAtualizada}
        />
      )}
    </div>
  );
}
