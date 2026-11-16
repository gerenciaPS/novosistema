/* eslint-disable max-lines */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  EspacoSemanaGestao,
  PagadorEscala,
  PlantaoSemanaGestao,
  SemanaGestaoEscala,
} from '@quero-cuidar/shared';
import { ChevronLeft, ChevronRight, Download, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';

import { getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import { DisponibilidadeGestaoTab } from './DisponibilidadeGestaoTab';
import { GestaoEscalaExportDialog } from './GestaoEscalaExportDialog';
import { GestaoMensalTab } from './GestaoMensalTab';
import { ProfissionaisEmpresaTab } from './ProfissionaisEmpresaTab';
import { SemanaGestaoGrid } from './SemanaGestaoGrid';
import {
  buscarSemanaGestao,
  confirmarRiscoSemanal,
  criarConviteGestor,
  listarPagadoresEscala,
  listarVinculosGestor,
} from './gestao-escala-api';
import { dataParam, moverSemana, segundaDaSemana } from './semana-gestao-date';
import './gestao-escala-approved.css';

type Tab = 'calendario' | 'mensal' | 'disponibilidade' | 'empresa';

interface InviteSelection {
  data: string;
  profissionalId?: string;
  pagadorId?: string;
}

function weekLabel(inicio: Date) {
  const fim = new Date(inicio);
  fim.setDate(fim.getDate() + 6);
  const format = (date: Date) =>
    date
      .toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
      })
      .replace('.', '')
      .toLowerCase();
  return `${format(inicio)} – ${format(fim)}`;
}

function WeekToolbar({
  inicio,
  visao,
  setInicio,
  setVisao,
  onExport,
  exportDisabled,
}: {
  inicio: Date;
  visao: 'profissional' | 'pagador';
  setInicio: (value: Date) => void;
  setVisao: (value: 'profissional' | 'pagador') => void;
  onExport: () => void;
  exportDisabled: boolean;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <button
        aria-label="Semana anterior"
        className="grid size-8 place-items-center rounded-full text-[var(--scale-teal)] hover:bg-white"
        type="button"
        onClick={() => setInicio(moverSemana(inicio, -1))}
      >
        <ChevronLeft className="size-4" />
      </button>
      <span className="min-w-48 text-center font-mono text-sm font-semibold">
        {weekLabel(inicio)}
      </span>
      <button
        aria-label="Próxima semana"
        className="grid size-8 place-items-center rounded-full text-[var(--scale-teal)] hover:bg-white"
        type="button"
        onClick={() => setInicio(moverSemana(inicio, 1))}
      >
        <ChevronRight className="size-4" />
      </button>
      <button
        className="ml-1 min-h-9 rounded-lg border border-[var(--scale-border)] bg-transparent px-4 text-xs font-semibold hover:bg-white"
        type="button"
        onClick={() => setInicio(segundaDaSemana())}
      >
        Hoje
      </button>
      <button
        className="min-h-9 rounded-lg border border-[var(--scale-border)] bg-white px-4 text-xs font-semibold text-[var(--scale-teal)] disabled:opacity-50"
        disabled={exportDisabled}
        type="button"
        onClick={onExport}
      >
        <Download aria-hidden="true" className="mr-1 inline size-3.5" />
        Exportar
      </button>
      <div className="scale-approved-tabs ml-auto" aria-label="Modo da grade">
        <button
          className="scale-approved-tab"
          data-active={visao === 'profissional'}
          type="button"
          onClick={() => setVisao('profissional')}
        >
          Por cuidador
        </button>
        <button
          className="scale-approved-tab"
          data-active={visao === 'pagador'}
          type="button"
          onClick={() => setVisao('pagador')}
        >
          Por cliente
        </button>
      </div>
    </div>
  );
}

function formatShift(space: EspacoSemanaGestao) {
  const options: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  };
  return `${space.turno === 'diurno' ? 'Diurno' : 'Noturno'} · ${new Date(space.inicio).toLocaleTimeString('pt-BR', options)}–${new Date(space.fim).toLocaleTimeString('pt-BR', options)} · ${space.pacienteNome}`;
}

function availableInviteSpaces(semana: SemanaGestaoEscala, selection: InviteSelection) {
  return semana.espacos.filter(
    (item) =>
      item.disponivel &&
      item.dataLocal === selection.data &&
      (!selection.pagadorId || item.pagadorId === selection.pagadorId),
  );
}

// The modal mirrors mutually exclusive entry modes (fixed caregiver or fixed payer).
// eslint-disable-next-line complexity
function InviteDialog({
  close,
  pending,
  selection,
  semana,
  submit,
}: {
  close: () => void;
  pending: boolean;
  selection?: InviteSelection;
  semana?: SemanaGestaoEscala;
  submit: (input: {
    espacoId: string;
    profissionalId: string;
    aceitarRiscoDuracao: boolean;
  }) => void;
}) {
  const [espacoId, setEspacoId] = useState('');
  const [profissionalId, setProfissionalId] = useState('');
  const [aceitarRiscoDuracao, setAceitarRiscoDuracao] = useState(false);
  if (!selection || !semana) return null;
  const spaces = availableInviteSpaces(semana, selection);
  const selectedSpace = spaces.find((item) => item.id === espacoId);
  const longerThanTwelve = selectedSpace
    ? new Date(selectedSpace.fim).getTime() - new Date(selectedSpace.inicio).getTime() >
      12 * 3600_000
    : false;
  const selectedProfessional = selection.profissionalId ?? profissionalId;
  const canSubmit = Boolean(
    espacoId && selectedProfessional && !pending && (!longerThanTwelve || aceitarRiscoDuracao),
  );
  return (
    <div aria-modal="true" className="scale-approved-modal-backdrop" role="dialog">
      <section className="scale-approved-modal grid gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">Novo plantão</h3>
            <p className="mt-1 text-xs text-[var(--scale-ink-soft)]">
              {new Date(`${selection.data}T12:00:00`).toLocaleDateString('pt-BR', {
                dateStyle: 'full',
              })}
            </p>
          </div>
          <button aria-label="Fechar" type="button" onClick={close}>
            <X className="size-4" />
          </button>
        </div>
        {selection.profissionalId && (
          <p className="rounded-lg bg-[var(--scale-teal-soft)] p-3 text-sm">
            <strong>Cuidador:</strong>{' '}
            {semana.profissionais.find((item) => item.id === selection.profissionalId)?.nome}
          </p>
        )}
        <label className="grid gap-1 text-xs font-semibold">
          Plantão vago
          <select
            className="scale-approved-input"
            value={espacoId}
            onChange={(event) => setEspacoId(event.target.value)}
          >
            <option value="">Selecione cliente e turno</option>
            {spaces.map((space) => (
              <option key={space.id} value={space.id}>
                {formatShift(space)}
              </option>
            ))}
          </select>
        </label>
        {!selection.profissionalId && (
          <label className="grid gap-1 text-xs font-semibold">
            Cuidador
            <select
              className="scale-approved-input"
              value={profissionalId}
              onChange={(event) => setProfissionalId(event.target.value)}
            >
              <option value="">Selecione</option>
              {semana.profissionais.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nome} · {item.categoria}
                </option>
              ))}
            </select>
          </label>
        )}
        {longerThanTwelve && (
          <label className="flex gap-2 rounded-lg bg-[var(--scale-amber-soft)] p-3 text-xs">
            <input
              checked={aceitarRiscoDuracao}
              type="checkbox"
              onChange={(event) => setAceitarRiscoDuracao(event.target.checked)}
            />
            Confirmo o risco de duração superior a 12 horas.
          </label>
        )}
        {spaces.length === 0 && (
          <p className="rounded-lg border border-dashed border-[var(--scale-border)] p-3 text-xs text-[var(--scale-ink-soft)]">
            Não há espaço vago gerado pela escala nesta célula.
          </p>
        )}
        <button
          className="min-h-10 rounded-lg bg-[var(--scale-teal)] text-sm font-semibold text-white disabled:opacity-50"
          disabled={!canSubmit}
          type="button"
          onClick={() =>
            submit({ espacoId, profissionalId: selectedProfessional, aceitarRiscoDuracao })
          }
        >
          Salvar plantão
        </button>
      </section>
    </div>
  );
}

function RiskDialog({
  pending,
  plantaoId,
  close,
  confirm,
}: {
  pending: boolean;
  plantaoId?: string;
  close: () => void;
  confirm: (plantaoId: string) => void;
}) {
  if (!plantaoId) return null;
  return (
    <div aria-modal="true" className="scale-approved-modal-backdrop" role="dialog">
      <section className="scale-approved-modal">
        <div className="flex items-start justify-between">
          <h3 className="text-lg font-bold">Limite semanal ultrapassado</h3>
          <button aria-label="Fechar" type="button" onClick={close}>
            <X className="size-4" />
          </button>
        </div>
        <div className="my-4 rounded-lg bg-[var(--scale-red-soft)] p-3 text-sm leading-6 text-[var(--scale-red)]">
          ⚠️ Este cuidador possui mais de dois plantões confirmados nesta semana para o mesmo
          pagador. Sua confirmação ficará registrada na auditoria.
        </div>
        <div className="flex justify-end gap-2">
          <button
            className="rounded-lg border border-[var(--scale-border)] px-4 py-2 text-sm"
            type="button"
            onClick={close}
          >
            Cancelar
          </button>
          <button
            className="rounded-lg bg-[var(--scale-red)] px-4 py-2 text-sm font-semibold text-white"
            disabled={pending}
            type="button"
            onClick={() => confirm(plantaoId)}
          >
            Confirmar mesmo assim
          </button>
        </div>
      </section>
    </div>
  );
}

function InfoDialog({ close, title, text }: { close: () => void; title?: string; text?: string }) {
  if (!title) return null;
  return (
    <div aria-modal="true" className="scale-approved-modal-backdrop" role="dialog">
      <section className="scale-approved-modal">
        <div className="flex items-start justify-between">
          <h3 className="text-lg font-bold">{title}</h3>
          <button aria-label="Fechar" type="button" onClick={close}>
            <X className="size-4" />
          </button>
        </div>
        <p className="my-4 text-sm leading-6 text-[var(--scale-ink-soft)]">{text}</p>
        <button
          className="w-full rounded-lg bg-[var(--scale-teal)] px-4 py-2 text-sm font-semibold text-white"
          type="button"
          onClick={close}
        >
          Entendi
        </button>
      </section>
    </div>
  );
}

function Sidebar({
  pagadores,
  profissionais,
  visao,
  selectedProfessionalIds,
  selectedPayerIds,
  toggleProfessional,
  togglePayer,
  showInfo,
}: {
  pagadores: PagadorEscala[];
  profissionais: SemanaGestaoEscala['profissionais'];
  visao: 'profissional' | 'pagador';
  selectedProfessionalIds: string[];
  selectedPayerIds: string[];
  toggleProfessional: (id: string) => void;
  togglePayer: (id: string) => void;
  showInfo: (title: string, text: string) => void;
}) {
  const [careSearch, setCareSearch] = useState('');
  const [payerSearch, setPayerSearch] = useState('');
  const caregivers = useMemo(
    () =>
      [...profissionais]
        .filter((item) =>
          item.nome.toLocaleLowerCase('pt-BR').includes(careSearch.toLocaleLowerCase('pt-BR')),
        )
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [careSearch, profissionais],
  );
  const company = pagadores.find((item) => item.tipo === 'empresa');
  const families = pagadores
    .filter((item) => item.tipo === 'familia' && item.status === 'ativo')
    .filter((item) =>
      item.nome.toLocaleLowerCase('pt-BR').includes(payerSearch.toLocaleLowerCase('pt-BR')),
    )
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const addProfessional = () =>
    showInfo(
      'Novo cuidador',
      'O cadastro de profissionais é feito pelo fluxo seguro de convite da plataforma. Após a conclusão do perfil, ele aparecerá aqui automaticamente.',
    );
  const addFamily = () =>
    showInfo(
      'Nova família',
      'A família ou um administrador deve criar e autorizar o vínculo com o gestor. Essa proteção mantém as permissões de contato e rotina sob controle da família.',
    );
  return (
    <aside className="scale-approved-sidebar">
      <section className="scale-approved-card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold">👥 Cuidadores</h2>
          <button
            aria-label="Novo cuidador"
            className="scale-approved-add"
            type="button"
            onClick={addProfessional}
          >
            +
          </button>
        </div>
        <input
          aria-label="Buscar cuidador"
          className="scale-approved-search mb-3"
          placeholder="Buscar cuidador…"
          value={careSearch}
          onChange={(event) => setCareSearch(event.target.value)}
        />
        <ul className="grid gap-1">
          {caregivers.map((item) => {
            const selected = selectedProfessionalIds.includes(item.id);
            return (
              <li className="flex items-center gap-1" key={item.id}>
                <label
                  className="scale-approved-filter-row min-w-0 flex-1"
                  data-selected={selected}
                  data-enabled={visao === 'profissional'}
                >
                  <input
                    aria-label={`Filtrar por ${item.nome}`}
                    checked={selected}
                    disabled={visao !== 'profissional'}
                    type="checkbox"
                    onChange={() => toggleProfessional(item.id)}
                  />
                  <span className="truncate">{item.nome}</span>
                </label>
                <button
                  aria-label={`Remover ${item.nome}`}
                  className="shrink-0 p-2 text-[var(--scale-red)] opacity-55 hover:opacity-100"
                  type="button"
                  onClick={() =>
                    showInfo(
                      'Remover cuidador',
                      'O profissional só pode ser desvinculado sem afetar contratos ativos. Use o fluxo administrativo de vínculos para concluir esta ação com auditoria.',
                    )
                  }
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
        {caregivers.length === 0 && (
          <p className="py-2 text-xs text-[var(--scale-ink-soft)]">Nenhum cuidador encontrado.</p>
        )}
      </section>
      <section className="scale-approved-card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold">🏠 Famílias (pagadores)</h2>
          <button
            aria-label="Nova família"
            className="scale-approved-add"
            type="button"
            onClick={addFamily}
          >
            +
          </button>
        </div>
        <input
          aria-label="Buscar família"
          className="scale-approved-search mb-3"
          placeholder="Buscar família…"
          value={payerSearch}
          onChange={(event) => setPayerSearch(event.target.value)}
        />
        {company &&
          (!payerSearch || 'presença empresa'.includes(payerSearch.toLocaleLowerCase('pt-BR'))) && (
            <label
              className="scale-approved-filter-row"
              data-selected={selectedPayerIds.includes(company.id)}
              data-enabled={visao === 'pagador'}
            >
              <input
                aria-label="Filtrar por Presença (empresa)"
                checked={selectedPayerIds.includes(company.id)}
                disabled={visao !== 'pagador'}
                type="checkbox"
                onChange={() => togglePayer(company.id)}
              />
              <span className="truncate">🏢 {company.nome} (empresa)</span>
            </label>
          )}
        {!company &&
          (!payerSearch || 'presença empresa'.includes(payerSearch.toLocaleLowerCase('pt-BR'))) && (
            <div className="flex min-h-8 items-center text-sm">🏢 Presença (empresa)</div>
          )}
        <ul className="grid gap-1">
          {families.map((item) => {
            const selected = selectedPayerIds.includes(item.id);
            return (
              <li className="flex items-center gap-1" key={item.id}>
                <label
                  className="scale-approved-filter-row min-w-0 flex-1"
                  data-selected={selected}
                  data-enabled={visao === 'pagador'}
                >
                  <input
                    aria-label={`Filtrar por ${item.nome}`}
                    checked={selected}
                    disabled={visao !== 'pagador'}
                    type="checkbox"
                    onChange={() => togglePayer(item.id)}
                  />
                  <span className="truncate">🏠 {item.nome}</span>
                </label>
                <button
                  aria-label={`Remover ${item.nome}`}
                  className="shrink-0 p-2 text-[var(--scale-red)] opacity-55 hover:opacity-100"
                  type="button"
                  onClick={() =>
                    showInfo(
                      'Remover família',
                      'O vínculo deve ser revogado pela família ou por um administrador. Plantões existentes permanecem preservados e auditáveis.',
                    )
                  }
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <div className="scale-approved-rule">
        <strong>Regra do MEI</strong>
        <br />
        Cada cuidador pode emitir no máximo 2 notas fiscais por semana para o mesmo CNPJ/CPF, para
        não caracterizar vínculo empregatício.
      </div>
    </aside>
  );
}

function WeekResult({
  data,
  error,
  loading,
  onConfirmRisk,
  onCreateInvite,
  onRemove,
  selectedRowIds,
  visao,
}: {
  data?: SemanaGestaoEscala;
  error: Error | null;
  loading: boolean;
  onConfirmRisk: (id: string) => void;
  onCreateInvite: (selection: InviteSelection) => void;
  onRemove: (plantao: PlantaoSemanaGestao) => void;
  selectedRowIds: string[];
  visao: 'profissional' | 'pagador';
}) {
  if (loading)
    return (
      <p className="p-5 text-sm text-[var(--scale-ink-soft)]">Carregando semana operacional...</p>
    );
  if (error)
    return (
      <p
        className="rounded-lg bg-[var(--scale-red-soft)] p-3 text-sm text-[var(--scale-red)]"
        role="alert"
      >
        {getApiErrorMessage(error, 'Não foi possível carregar a semana.')}
      </p>
    );
  return data ? (
    <SemanaGestaoGrid
      semana={data}
      selectedRowIds={selectedRowIds}
      visao={visao}
      onConfirmRisk={onConfirmRisk}
      onCreateInvite={onCreateInvite}
      onRemove={onRemove}
    />
  ) : null;
}

// Page-level state coordinates the active tab, weekly grouping, both filters and dialogs.
// eslint-disable-next-line complexity
export function GestaoEscalasPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const queryClient = useQueryClient();
  const [aba, setAba] = useState<Tab>('calendario');
  const [inicio, setInicio] = useState(() => segundaDaSemana());
  const [visao, setVisao] = useState<'profissional' | 'pagador'>('profissional');
  const [selectedProfessionalIds, setSelectedProfessionalIds] = useState<string[]>([]);
  const [selectedPayerIds, setSelectedPayerIds] = useState<string[]>([]);
  const [riscoSelecionado, setRiscoSelecionado] = useState<string>();
  const [conviteSelecionado, setConviteSelecionado] = useState<InviteSelection>();
  const [info, setInfo] = useState<{ title: string; text: string }>();
  const [exportar, setExportar] = useState(false);
  const inicioParam = dataParam(inicio);
  useQuery({ queryKey: ['vinculos-gestor-escala'], queryFn: listarVinculosGestor });
  const pagadores = useQuery({ queryKey: ['pagadores-escala'], queryFn: listarPagadoresEscala });
  const semana = useQuery({
    queryKey: ['semana-gestao-escala', inicioParam, visao],
    queryFn: () => buscarSemanaGestao(inicioParam, visao),
    enabled: usuario?.tipo === 'gestor_escala' || usuario?.tipo === 'admin',
  });
  const confirmarRisco = useMutation({
    mutationFn: confirmarRiscoSemanal,
    onSuccess: () => {
      setRiscoSelecionado(undefined);
      void queryClient.invalidateQueries({ queryKey: ['semana-gestao-escala'] });
    },
  });
  const criarConvite = useMutation({
    mutationFn: criarConviteGestor,
    onSuccess: () => {
      setConviteSelecionado(undefined);
      void queryClient.invalidateQueries({ queryKey: ['semana-gestao-escala'] });
      void queryClient.invalidateQueries({ queryKey: ['fechamento-mes-gestao'] });
    },
  });
  if (!usuario) return <Navigate replace to="/login" />;
  if (!['gestor_escala', 'admin'].includes(usuario.tipo)) return <Navigate replace to="/painel" />;
  const professionals = semana.data?.profissionais ?? [];
  const payerList = pagadores.data ?? [];
  function changeView(value: 'profissional' | 'pagador') {
    setSelectedProfessionalIds([]);
    setSelectedPayerIds([]);
    setVisao(value);
  }
  function toggleId(id: string, setter: React.Dispatch<React.SetStateAction<string[]>>) {
    setter((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }
  const selectedRowIds = visao === 'profissional' ? selectedProfessionalIds : selectedPayerIds;
  return (
    <div className="scale-approved-shell">
      <header className="scale-approved-header">
        <Link className="block" to="/painel">
          <h1 className="scale-approved-title">Presença Saúde</h1>
          <p className="mt-1 text-[13px] text-[var(--scale-ink-soft)]">
            Escala Home Care — controle de plantões MEI
          </p>
        </Link>
        <nav className="scale-approved-tabs" aria-label="Seções da gestão de escala">
          <button
            className="scale-approved-tab"
            data-active={aba === 'calendario'}
            type="button"
            onClick={() => setAba('calendario')}
          >
            📅 Calendário
          </button>
          <button
            className="scale-approved-tab"
            data-active={aba === 'mensal'}
            type="button"
            onClick={() => setAba('mensal')}
          >
            🏠 Gestão mensal
          </button>
          <button
            className="scale-approved-tab"
            data-active={aba === 'disponibilidade'}
            type="button"
            onClick={() => setAba('disponibilidade')}
          >
            💬 Disponibilidade
          </button>
          <button
            className="scale-approved-tab"
            data-active={aba === 'empresa'}
            type="button"
            onClick={() => setAba('empresa')}
          >
            🏢 Empresa
          </button>
        </nav>
      </header>
      <div className="scale-approved-layout" data-full={aba === 'empresa'}>
        {aba !== 'empresa' && (
          <Sidebar
            pagadores={payerList}
            profissionais={professionals}
            selectedPayerIds={selectedPayerIds}
            selectedProfessionalIds={selectedProfessionalIds}
            showInfo={(title, text) => setInfo({ title, text })}
            togglePayer={(id) => toggleId(id, setSelectedPayerIds)}
            toggleProfessional={(id) => toggleId(id, setSelectedProfessionalIds)}
            visao={visao}
          />
        )}
        <main className="min-w-0">
          {aba === 'calendario' ? (
            <>
              <WeekToolbar
                exportDisabled={!semana.data}
                inicio={inicio}
                onExport={() => setExportar(true)}
                setInicio={setInicio}
                setVisao={changeView}
                visao={visao}
              />
              <WeekResult
                data={semana.data}
                error={semana.error}
                loading={semana.isLoading}
                onConfirmRisk={setRiscoSelecionado}
                onCreateInvite={setConviteSelecionado}
                onRemove={() =>
                  setInfo({
                    title: 'Remover plantão',
                    text: 'Plantões confirmados não podem ser removidos silenciosamente. Abra os detalhes do plantão e siga o fluxo de cancelamento, com notificação e regras financeiras quando aplicáveis.',
                  })
                }
                selectedRowIds={selectedRowIds}
                visao={visao}
              />
            </>
          ) : aba === 'mensal' ? (
            <GestaoMensalTab payers={payerList} professionals={professionals} />
          ) : aba === 'disponibilidade' ? (
            <DisponibilidadeGestaoTab pagadores={payerList} profissionais={professionals} />
          ) : (
            <ProfissionaisEmpresaTab />
          )}
        </main>
      </div>
      <RiskDialog
        close={() => setRiscoSelecionado(undefined)}
        confirm={(id) => confirmarRisco.mutate(id)}
        pending={confirmarRisco.isPending}
        plantaoId={riscoSelecionado}
      />
      <InviteDialog
        close={() => setConviteSelecionado(undefined)}
        key={
          conviteSelecionado
            ? `${conviteSelecionado.data}-${conviteSelecionado.profissionalId ?? conviteSelecionado.pagadorId}`
            : 'closed'
        }
        pending={criarConvite.isPending}
        selection={conviteSelecionado}
        semana={semana.data}
        submit={(input) => criarConvite.mutate(input)}
      />
      <InfoDialog close={() => setInfo(undefined)} text={info?.text} title={info?.title} />
      {exportar && semana.data && (
        <GestaoEscalaExportDialog
          close={() => setExportar(false)}
          selectedRowIds={selectedRowIds}
          semana={semana.data}
          visao={visao}
        />
      )}
    </div>
  );
}
