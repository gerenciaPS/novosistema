/* eslint-disable max-lines */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AtribuirPlantoesMensaisBody,
  CancelarPlantaoMensalBody,
  CasaGestaoMensal,
  EditarEspacoMensalBody,
  EspacoGestaoMensal,
  PagadorEscala,
  ProfissionalGestaoEscala,
  SalvarConfiguracaoCasaBody,
} from '@quero-cuidar/shared';
import {
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  History,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { getApiErrorMessage } from '@/lib/auth-api';
import {
  atribuirPlantoesMensais,
  cancelarPlantaoMensal,
  criarEspacoExtraMensal,
  editarEspacoMensal,
  gerarCompetenciaMensal,
  listarCasasGestaoMensal,
  listarEspacosGestaoMensal,
  listarHistoricoEspaco,
  publicarCompetenciaMensal,
  salvarConfiguracaoCasa,
} from './gestao-escala-api';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const REASONS = [
  ['troca_profissional', 'Troca solicitada pelo profissional'],
  ['falta', 'Falta'],
  ['pedido_familia', 'Pedido da família'],
  ['alteracao_demanda', 'Alteração de demanda do cliente'],
  ['correcao_lancamento', 'Correção de lançamento'],
  ['outro', 'Outro'],
] as const;

function monthParam(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`;
}

function moveMonth(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1, 12);
}

function localDay(iso: string) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

function timeLabel(iso: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

function money(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

const AUDIT_FIELD_LABELS: Record<string, string> = {
  inicio: 'Início',
  fim: 'Fim',
  valor: 'Valor',
  valor_bruto: 'Valor',
  valor_estimado: 'Valor',
  observacoes: 'Observações',
  observacao: 'Observações',
  profissional_id: 'Profissional',
  pagador_escala_id: 'Pagador',
  status: 'Status',
};

function auditValue(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

function auditFieldValue(state: Record<string, unknown>, field: string) {
  if (field === 'valor') return state.valor ?? state.valor_bruto ?? state.valor_estimado;
  if (field === 'observacoes') return state.observacoes ?? state.observacao;
  return state[field];
}

function dateTimeLocal(iso: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}T${value.hour}:${value.minute}`;
}

function localInputToIso(value: string) {
  return new Date(value).toISOString();
}

function monthDays(date: Date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstWeekday = new Date(year, month, 1, 12).getDay();
  const count = new Date(year, month + 1, 0, 12).getDate();
  return [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: count }, (_, index) => {
      const day = index + 1;
      return {
        day,
        key: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      };
    }),
  ];
}

function ConfigForm({
  casa,
  pagadores,
  close,
}: {
  casa: CasaGestaoMensal;
  pagadores: PagadorEscala[];
  close: () => void;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<SalvarConfiguracaoCasaBody>({
    modalidade: casa.modalidade ?? 'vinte_quatro_horas',
    diasSemana: casa.diasSemana.length ? casa.diasSemana : [0, 1, 2, 3, 4, 5, 6],
    horarioDiaInicio: casa.horarioDiaInicio ?? '07:00',
    horarioDiaFim: casa.horarioDiaFim ?? '19:00',
    horarioNoiteInicio: casa.horarioNoiteInicio ?? '19:00',
    horarioNoiteFim: casa.horarioNoiteFim ?? '07:00',
    valorPadrao: casa.valorPadrao ?? 0,
    pagadorPadraoId: casa.pagadorPadraoId,
  });
  const mutation = useMutation({
    mutationFn: () => salvarConfiguracaoCasa(casa.pacienteId, form),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['casas-gestao-mensal'] });
      close();
    },
  });
  function toggleDay(day: number) {
    setForm((current) => ({
      ...current,
      diasSemana: current.diasSemana.includes(day)
        ? current.diasSemana.filter((item) => item !== day)
        : [...current.diasSemana, day].sort(),
    }));
  }
  return (
    <div className="scale-approved-modal-backdrop" role="dialog" aria-modal="true">
      <section className="scale-approved-modal" data-wide="true">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">Configuração da casa</h3>
            <p className="text-xs text-[var(--scale-ink-soft)]">{casa.pacienteNome}</p>
          </div>
          <button aria-label="Fechar" type="button" onClick={close}>
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-semibold sm:col-span-2">
            Modalidade de cobertura
            <select
              className="scale-approved-input"
              value={form.modalidade}
              onChange={(event) =>
                setForm({ ...form, modalidade: event.target.value as typeof form.modalidade })
              }
            >
              <option value="vinte_quatro_horas">24 horas — dia e noite</option>
              <option value="somente_dia">Somente dia</option>
              <option value="somente_noite">Somente noite</option>
              <option value="dias_especificos">Dias específicos</option>
            </select>
          </label>
          <div className="sm:col-span-2">
            <span className="text-xs font-semibold">Dias da semana</span>
            <div className="mt-1 flex flex-wrap gap-1">
              {WEEKDAYS.map((label, day) => (
                <button
                  key={label}
                  className="rounded-lg border px-2 py-1 text-xs"
                  data-selected={form.diasSemana.includes(day)}
                  type="button"
                  onClick={() => toggleDay(day)}
                >
                  {form.diasSemana.includes(day) ? '✓ ' : ''}
                  {label}
                </button>
              ))}
            </div>
          </div>
          <label className="grid gap-1 text-xs font-semibold">
            Dia — início
            <input
              className="scale-approved-input"
              type="time"
              value={form.horarioDiaInicio}
              onChange={(event) => setForm({ ...form, horarioDiaInicio: event.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Dia — fim
            <input
              className="scale-approved-input"
              type="time"
              value={form.horarioDiaFim}
              onChange={(event) => setForm({ ...form, horarioDiaFim: event.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Noite — início
            <input
              className="scale-approved-input"
              type="time"
              value={form.horarioNoiteInicio}
              onChange={(event) => setForm({ ...form, horarioNoiteInicio: event.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Noite — fim
            <input
              className="scale-approved-input"
              type="time"
              value={form.horarioNoiteFim}
              onChange={(event) => setForm({ ...form, horarioNoiteFim: event.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Valor padrão
            <input
              className="scale-approved-input"
              min="0"
              step="0.01"
              type="number"
              value={form.valorPadrao}
              onChange={(event) => setForm({ ...form, valorPadrao: Number(event.target.value) })}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Pagador padrão
            <select
              className="scale-approved-input"
              value={form.pagadorPadraoId ?? ''}
              onChange={(event) =>
                setForm({ ...form, pagadorPadraoId: event.target.value || null })
              }
            >
              <option value="">Selecione</option>
              {pagadores
                .filter((item) => item.status === 'ativo')
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nome} · {item.tipo}
                  </option>
                ))}
            </select>
          </label>
        </div>
        {mutation.error && (
          <p className="mt-3 text-sm text-[var(--scale-red)]" role="alert">
            {getApiErrorMessage(mutation.error, 'Não foi possível salvar a configuração.')}
          </p>
        )}
        <button
          className="mt-4 min-h-10 w-full rounded-lg bg-[var(--scale-teal)] text-sm font-semibold text-white disabled:opacity-50"
          disabled={mutation.isPending || form.diasSemana.length === 0}
          type="button"
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending ? 'Salvando...' : 'Salvar configuração'}
        </button>
      </section>
    </div>
  );
}

// eslint-disable-next-line complexity
function AssignDialog({
  close,
  selected,
  professionals,
  payers,
  published,
  defaultValue,
  defaultPayerId,
}: {
  close: () => void;
  selected: string[];
  professionals: ProfissionalGestaoEscala[];
  payers: PagadorEscala[];
  published: boolean;
  defaultValue: number;
  defaultPayerId: string | null;
}) {
  const queryClient = useQueryClient();
  const defaultPayer = payers.find((item) => item.id === defaultPayerId);
  const [form, setForm] = useState<AtribuirPlantoesMensaisBody>({
    espacoIds: selected,
    profissionalId: '',
    valor: defaultValue,
    pagadorId: defaultPayerId ?? '',
    quemPaga: defaultPayer?.tipo ?? 'empresa',
    destinatarioNota: defaultPayer?.tipo ?? 'empresa',
    transporteTipo: 'nao_se_aplica',
    transporteValor: 0,
    observacoes: '',
    aceitarRiscoMei: false,
    motivoCodigo: null,
    motivoTexto: null,
  });
  const mutation = useMutation({
    mutationFn: () => atribuirPlantoesMensais(form),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['espacos-gestao-mensal'] });
      await queryClient.invalidateQueries({ queryKey: ['semana-gestao-escala'] });
      close();
    },
  });
  const validReason = !published || Boolean(form.motivoCodigo || form.motivoTexto?.trim());
  return (
    <div className="scale-approved-modal-backdrop" role="dialog" aria-modal="true">
      <section className="scale-approved-modal" data-wide="true">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-bold">Preencher plantões</h3>
            <p className="text-xs text-[var(--scale-ink-soft)]">
              {selected.length} espaço(s) selecionado(s)
            </p>
          </div>
          <button aria-label="Fechar" type="button" onClick={close}>
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-semibold sm:col-span-2">
            Profissional
            <select
              className="scale-approved-input"
              value={form.profissionalId}
              onChange={(event) => setForm({ ...form, profissionalId: event.target.value })}
            >
              <option value="">Selecione</option>
              {[...professionals]
                .sort((a, b) => a.nome.localeCompare(b.nome))
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nome} · {item.categoria}
                  </option>
                ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Valor combinado
            <input
              className="scale-approved-input"
              min="0.01"
              step="0.01"
              type="number"
              value={form.valor}
              onChange={(event) => setForm({ ...form, valor: Number(event.target.value) })}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Pagador
            <select
              className="scale-approved-input"
              value={form.pagadorId}
              onChange={(event) => {
                const pagador = payers.find((item) => item.id === event.target.value);
                setForm({
                  ...form,
                  pagadorId: event.target.value,
                  quemPaga: pagador?.tipo ?? form.quemPaga,
                  destinatarioNota: pagador?.tipo ?? form.destinatarioNota,
                });
              }}
            >
              <option value="">Selecione</option>
              {payers
                .filter((item) => item.status === 'ativo')
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nome}
                  </option>
                ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Quem paga
            <input
              className="scale-approved-input"
              readOnly
              value={form.quemPaga === 'empresa' ? 'Empresa' : 'Família responsável'}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Nota fiscal para
            <select
              className="scale-approved-input"
              value={form.destinatarioNota}
              onChange={(event) =>
                setForm({ ...form, destinatarioNota: event.target.value as 'empresa' | 'familia' })
              }
            >
              <option value="empresa">Empresa</option>
              <option value="familia">Família</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Transporte
            <select
              className="scale-approved-input"
              value={form.transporteTipo}
              onChange={(event) =>
                setForm({
                  ...form,
                  transporteTipo: event.target.value as typeof form.transporteTipo,
                })
              }
            >
              <option value="nao_se_aplica">Não se aplica</option>
              <option value="uber_empresa">Uber pela empresa</option>
              <option value="uber_familia">Uber pela família</option>
              <option value="ja_pago">Já pago</option>
              <option value="reembolsar">Reembolsar</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Valor do transporte
            <input
              className="scale-approved-input"
              min="0"
              step="0.01"
              type="number"
              value={form.transporteValor}
              onChange={(event) =>
                setForm({ ...form, transporteValor: Number(event.target.value) })
              }
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold sm:col-span-2">
            Observações
            <textarea
              className="scale-approved-input min-h-20"
              value={form.observacoes}
              onChange={(event) => setForm({ ...form, observacoes: event.target.value })}
            />
          </label>
          {published && (
            <>
              <label className="grid gap-1 text-xs font-semibold">
                Motivo da alteração
                <select
                  className="scale-approved-input"
                  value={form.motivoCodigo ?? ''}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      motivoCodigo: (event.target.value || null) as typeof form.motivoCodigo,
                    })
                  }
                >
                  <option value="">Selecione</option>
                  {REASONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                Complemento
                <input
                  className="scale-approved-input"
                  value={form.motivoTexto ?? ''}
                  onChange={(event) =>
                    setForm({ ...form, motivoTexto: event.target.value || null })
                  }
                />
              </label>
            </>
          )}
          <label className="flex gap-2 rounded-lg bg-[var(--scale-amber-soft)] p-3 text-xs sm:col-span-2">
            <input
              checked={form.aceitarRiscoMei}
              type="checkbox"
              onChange={(event) => setForm({ ...form, aceitarRiscoMei: event.target.checked })}
            />
            Confirmo a ciência caso esta atribuição projete mais de dois plantões na semana para o
            mesmo pagador.
          </label>
        </div>
        {mutation.error && (
          <p className="mt-3 text-sm text-[var(--scale-red)]" role="alert">
            {getApiErrorMessage(mutation.error, 'Não foi possível atribuir os plantões.')}
          </p>
        )}
        <button
          className="mt-4 min-h-10 w-full rounded-lg bg-[var(--scale-teal)] text-sm font-semibold text-white disabled:opacity-50"
          disabled={
            mutation.isPending ||
            !form.profissionalId ||
            !form.pagadorId ||
            form.valor <= 0 ||
            !validReason
          }
          type="button"
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending ? 'Salvando...' : 'Enviar convite para os plantões'}
        </button>
      </section>
    </div>
  );
}

function ExtraDialog({
  close,
  competenciaId,
  published,
}: {
  close: () => void;
  competenciaId: string;
  published: boolean;
}) {
  const queryClient = useQueryClient();
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');
  const [valor, setValor] = useState(0);
  const [motivoCodigo, setMotivoCodigo] = useState<string>('');
  const [motivoTexto, setMotivoTexto] = useState('');
  const mutation = useMutation({
    mutationFn: () =>
      criarEspacoExtraMensal(competenciaId, {
        inicio: new Date(inicio).toISOString(),
        fim: new Date(fim).toISOString(),
        valor,
        motivoCodigo: (motivoCodigo || null) as never,
        motivoTexto: motivoTexto || null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['espacos-gestao-mensal'] });
      close();
    },
  });
  return (
    <div className="scale-approved-modal-backdrop" role="dialog" aria-modal="true">
      <section className="scale-approved-modal">
        <div className="flex justify-between">
          <h3 className="text-lg font-bold">Plantão extra</h3>
          <button aria-label="Fechar" type="button" onClick={close}>
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-4 grid gap-3">
          <label className="grid gap-1 text-xs font-semibold">
            Início
            <input
              className="scale-approved-input"
              type="datetime-local"
              value={inicio}
              onChange={(event) => setInicio(event.target.value)}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Fim
            <input
              className="scale-approved-input"
              type="datetime-local"
              value={fim}
              onChange={(event) => setFim(event.target.value)}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Valor padrão deste espaço
            <input
              className="scale-approved-input"
              min="0"
              step="0.01"
              type="number"
              value={valor}
              onChange={(event) => setValor(Number(event.target.value))}
            />
          </label>
          {published && (
            <>
              <label className="grid gap-1 text-xs font-semibold">
                Motivo
                <select
                  className="scale-approved-input"
                  value={motivoCodigo}
                  onChange={(event) => setMotivoCodigo(event.target.value)}
                >
                  <option value="">Selecione</option>
                  {REASONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                Complemento
                <input
                  className="scale-approved-input"
                  value={motivoTexto}
                  onChange={(event) => setMotivoTexto(event.target.value)}
                />
              </label>
            </>
          )}
        </div>
        {mutation.error && (
          <p className="mt-3 text-sm text-[var(--scale-red)]" role="alert">
            {getApiErrorMessage(mutation.error, 'Não foi possível criar o plantão extra.')}
          </p>
        )}
        <button
          className="mt-4 min-h-10 w-full rounded-lg bg-[var(--scale-teal)] text-sm font-semibold text-white disabled:opacity-50"
          disabled={
            !inicio ||
            !fim ||
            mutation.isPending ||
            (published && !motivoCodigo && !motivoTexto.trim())
          }
          type="button"
          onClick={() => mutation.mutate()}
        >
          Criar espaço extra
        </button>
      </section>
    </div>
  );
}

// eslint-disable-next-line complexity
function SlotDetailDialog({ item, close }: { item: EspacoGestaoMensal; close: () => void }) {
  const queryClient = useQueryClient();
  const published = item.competenciaStatus === 'publicada';
  const [form, setForm] = useState<EditarEspacoMensalBody>({
    plantaoId: item.plantaoId,
    inicio: dateTimeLocal(item.inicio),
    fim: dateTimeLocal(item.fim),
    valor: item.valorBruto ?? item.valorEstimado,
    observacoes: item.observacoes ?? '',
    motivoCodigo: null,
    motivoTexto: null,
  });
  const [cancelForm, setCancelForm] = useState<CancelarPlantaoMensalBody>({
    motivoCodigo: 'alteracao_demanda',
    motivoTexto: '',
  });
  const history = useQuery({
    queryKey: ['historico-espaco-gestao', item.espacoId],
    queryFn: () => listarHistoricoEspaco(item.espacoId),
  });
  const edit = useMutation({
    mutationFn: () =>
      editarEspacoMensal(item.espacoId, {
        ...form,
        inicio: localInputToIso(form.inicio),
        fim: localInputToIso(form.fim),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['espacos-gestao-mensal'] });
      await queryClient.invalidateQueries({
        queryKey: ['historico-espaco-gestao', item.espacoId],
      });
      close();
    },
  });
  const cancel = useMutation({
    mutationFn: () => cancelarPlantaoMensal(item.plantaoId!, cancelForm),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['espacos-gestao-mensal'] });
      close();
    },
  });
  const error = edit.error ?? cancel.error ?? history.error;
  const validEditReason = !published || Boolean(form.motivoCodigo || form.motivoTexto?.trim());
  const canCancel = Boolean(
    item.plantaoId &&
    !['em_andamento', 'finalizado', 'cancelado'].includes(item.plantaoStatus ?? ''),
  );
  return (
    <div className="scale-approved-modal-backdrop" role="dialog" aria-modal="true">
      <section className="scale-approved-modal" data-wide="true">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">Detalhes do plantão</h3>
            <p className="text-xs text-[var(--scale-ink-soft)]">
              {item.profissionalNome ?? 'Espaço ainda sem profissional'} ·{' '}
              {item.plantaoStatus ?? item.espacoStatus}
            </p>
          </div>
          <button aria-label="Fechar" type="button" onClick={close}>
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-semibold">
            Início
            <input
              className="scale-approved-input"
              type="datetime-local"
              value={form.inicio}
              onChange={(event) => setForm({ ...form, inicio: event.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Fim
            <input
              className="scale-approved-input"
              type="datetime-local"
              value={form.fim}
              onChange={(event) => setForm({ ...form, fim: event.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Valor
            <input
              className="scale-approved-input"
              min="0"
              step="0.01"
              type="number"
              value={form.valor}
              onChange={(event) => setForm({ ...form, valor: Number(event.target.value) })}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold sm:col-span-2">
            Observações
            <textarea
              className="scale-approved-input min-h-20"
              value={form.observacoes}
              onChange={(event) => setForm({ ...form, observacoes: event.target.value })}
            />
          </label>
          {published && (
            <>
              <label className="grid gap-1 text-xs font-semibold">
                Motivo da alteração
                <select
                  className="scale-approved-input"
                  value={form.motivoCodigo ?? ''}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      motivoCodigo: (event.target.value || null) as typeof form.motivoCodigo,
                    })
                  }
                >
                  <option value="">Selecione</option>
                  {REASONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                Detalhes do motivo
                <input
                  className="scale-approved-input"
                  value={form.motivoTexto ?? ''}
                  onChange={(event) => setForm({ ...form, motivoTexto: event.target.value })}
                />
              </label>
            </>
          )}
        </div>
        <button
          className="scale-month-primary mt-4 w-full"
          disabled={edit.isPending || !validEditReason}
          type="button"
          onClick={() => edit.mutate()}
        >
          <Pencil className="size-4" /> Salvar alteração deste plantão
        </button>

        {canCancel && (
          <div className="mt-5 grid gap-2 border-t border-[var(--scale-border)] pt-4">
            <h4 className="text-sm font-bold text-[var(--scale-red)]">Cancelar este plantão</h4>
            <select
              className="scale-approved-input"
              value={cancelForm.motivoCodigo}
              onChange={(event) =>
                setCancelForm({
                  ...cancelForm,
                  motivoCodigo: event.target.value as CancelarPlantaoMensalBody['motivoCodigo'],
                })
              }
            >
              {REASONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <textarea
              className="scale-approved-input min-h-16"
              placeholder="Explique o motivo do cancelamento"
              value={cancelForm.motivoTexto}
              onChange={(event) =>
                setCancelForm({ ...cancelForm, motivoTexto: event.target.value })
              }
            />
            <button
              className="scale-month-danger"
              disabled={cancel.isPending || cancelForm.motivoTexto.trim().length < 3}
              type="button"
              onClick={() => cancel.mutate()}
            >
              <Trash2 className="size-4" /> Cancelar somente este plantão
            </button>
          </div>
        )}

        <div className="mt-5 border-t border-[var(--scale-border)] pt-4">
          <h4 className="flex items-center gap-2 text-sm font-bold">
            <History className="size-4" /> Histórico imutável
          </h4>
          <div className="mt-2 grid max-h-48 gap-2 overflow-y-auto">
            {history.isLoading && <p className="text-xs">Carregando histórico...</p>}
            {history.data?.length === 0 && (
              <p className="text-xs text-[var(--scale-ink-soft)]">Nenhuma alteração registrada.</p>
            )}
            {history.data?.map((entry) => (
              <div
                className="rounded-md border border-[var(--scale-border)] p-2 text-xs"
                key={entry.id}
              >
                <strong>{entry.acao}</strong> · {new Date(entry.criadoEm).toLocaleString('pt-BR')}
                <div>{entry.atorEmail ?? 'Sistema'}</div>
                {(entry.motivoTexto || entry.motivoCodigo) && (
                  <div className="text-[var(--scale-ink-soft)]">
                    Motivo: {entry.motivoTexto || entry.motivoCodigo}
                  </div>
                )}
                {entry.camposAlterados.map((field) => (
                  <div className="mt-1" key={field}>
                    <strong>{AUDIT_FIELD_LABELS[field] ?? field}:</strong>{' '}
                    {auditValue(auditFieldValue(entry.estadoAnterior, field))} →{' '}
                    {auditValue(auditFieldValue(entry.estadoNovo, field))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
        {error && (
          <p className="mt-3 text-sm text-[var(--scale-red)]" role="alert">
            {getApiErrorMessage(error, 'Não foi possível concluir a alteração.')}
          </p>
        )}
      </section>
    </div>
  );
}

// eslint-disable-next-line complexity
function SlotCard({
  item,
  selected,
  toggle,
  openDetails,
}: {
  item: EspacoGestaoMensal;
  selected: boolean;
  toggle: () => void;
  openDetails: () => void;
}) {
  const open = !item.plantaoId && item.espacoStatus === 'vago';
  const label = item.profissionalNome ?? (open ? 'Em aberto' : item.espacoStatus);
  const history = useQuery({
    queryKey: ['historico-espaco-gestao', item.espacoId],
    queryFn: () => listarHistoricoEspaco(item.espacoId),
    enabled: item.possuiHistorico,
  });
  return (
    <div
      className="scale-month-slot"
      data-open={open}
      data-selected={selected}
      data-turno={
        item.tipoTurno.startsWith('noturno')
          ? 'noite'
          : item.tipoTurno.startsWith('diurno')
            ? 'dia'
            : 'extra'
      }
      title={`${label} · ${money(item.valorBruto ?? item.valorEstimado)}`}
    >
      <button className="scale-month-slot-main" type="button" onClick={open ? toggle : openDetails}>
        <span>
          {item.tipoTurno.startsWith('noturno')
            ? '🌙'
            : item.tipoTurno.startsWith('diurno')
              ? '☀️'
              : '✦'}{' '}
          {timeLabel(item.inicio)}–{timeLabel(item.fim)}
        </span>
        <strong>{label}</strong>
        <small>
          {item.plantaoStatus ?? (item.origem === 'extra' ? 'Extra' : 'Vago')} ·{' '}
          {money(item.valorBruto ?? item.valorEstimado)}
        </small>
      </button>
      <button
        aria-label="Editar este plantão e ver histórico"
        className="scale-month-edit"
        title="Editar este plantão e ver histórico"
        type="button"
        onClick={openDetails}
      >
        <Pencil className="size-3" />
      </button>
      {item.possuiHistorico && (
        <span aria-label="Possui histórico" className="scale-month-history">
          ↺
        </span>
      )}
      {item.possuiHistorico && (
        <div className="scale-month-hover-history" role="tooltip">
          <strong>Últimas alterações</strong>
          {history.data?.slice(0, 3).map((entry) => (
            <div key={entry.id}>
              <span>
                {entry.acao} · {new Date(entry.criadoEm).toLocaleDateString('pt-BR')}
              </span>
              {entry.camposAlterados.slice(0, 2).map((field) => (
                <small key={field}>
                  {AUDIT_FIELD_LABELS[field] ?? field}:{' '}
                  {auditValue(auditFieldValue(entry.estadoAnterior, field))} →{' '}
                  {auditValue(auditFieldValue(entry.estadoNovo, field))}
                </small>
              ))}
            </div>
          ))}
          <small>Clique no lápis para ver o histórico completo.</small>
        </div>
      )}
    </div>
  );
}

// eslint-disable-next-line complexity
export function GestaoMensalTab({
  professionals,
  payers,
}: {
  professionals: ProfissionalGestaoEscala[];
  payers: PagadorEscala[];
}) {
  const queryClient = useQueryClient();
  const [month, setMonth] = useState(() => new Date());
  const [patientId, setPatientId] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [configOpen, setConfigOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [extraOpen, setExtraOpen] = useState(false);
  const [detail, setDetail] = useState<EspacoGestaoMensal | null>(null);
  const monthValue = monthParam(month);
  const houses = useQuery({ queryKey: ['casas-gestao-mensal'], queryFn: listarCasasGestaoMensal });
  useEffect(() => {
    if (!patientId && houses.data?.[0]) setPatientId(houses.data[0].pacienteId);
  }, [houses.data, patientId]);
  useEffect(() => setSelected([]), [patientId, monthValue]);
  const spaces = useQuery({
    queryKey: ['espacos-gestao-mensal', patientId, monthValue],
    queryFn: () => listarEspacosGestaoMensal(patientId, monthValue),
    enabled: Boolean(patientId),
  });
  const house = houses.data?.find((item) => item.pacienteId === patientId);
  const allowedPayers = useMemo(
    () =>
      payers.filter(
        (payer) =>
          payer.status === 'ativo' &&
          (payer.tipo === 'empresa' || (house && payer.familiaId === house.familiaId)),
      ),
    [house, payers],
  );
  const competenceId = spaces.data?.[0]?.competenciaId;
  const published = spaces.data?.[0]?.competenciaStatus === 'publicada';
  const generate = useMutation({
    mutationFn: () => gerarCompetenciaMensal(patientId, monthValue),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['espacos-gestao-mensal'] });
    },
  });
  const publish = useMutation({
    mutationFn: () => publicarCompetenciaMensal(competenceId!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['espacos-gestao-mensal'] });
    },
  });
  const byDay = useMemo(() => {
    const map = new Map<string, EspacoGestaoMensal[]>();
    for (const item of spaces.data ?? [])
      map.set(localDay(item.inicio), [...(map.get(localDay(item.inicio)) ?? []), item]);
    return map;
  }, [spaces.data]);
  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }
  const error = houses.error ?? spaces.error ?? generate.error ?? publish.error;
  return (
    <div className="grid gap-4">
      <section className="scale-approved-card">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Casa"
            className="scale-approved-input max-w-72"
            value={patientId}
            onChange={(event) => setPatientId(event.target.value)}
          >
            <option value="">Selecione a casa</option>
            {houses.data?.map((item) => (
              <option key={item.pacienteId} value={item.pacienteId}>
                {item.pacienteNome}
              </option>
            ))}
          </select>
          <button
            aria-label="Mês anterior"
            className="scale-month-nav"
            type="button"
            onClick={() => setMonth(moveMonth(month, -1))}
          >
            <ChevronLeft className="size-4" />
          </button>
          <strong className="min-w-36 text-center capitalize">
            {month.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
          </strong>
          <button
            aria-label="Próximo mês"
            className="scale-month-nav"
            type="button"
            onClick={() => setMonth(moveMonth(month, 1))}
          >
            <ChevronRight className="size-4" />
          </button>
          <div className="ml-auto flex flex-wrap gap-2">
            {house && (
              <button
                className="scale-month-action"
                type="button"
                onClick={() => setConfigOpen(true)}
              >
                Configurar casa
              </button>
            )}
            {house?.configuracaoId && !competenceId && (
              <button
                className="scale-month-primary"
                disabled={generate.isPending}
                type="button"
                onClick={() => generate.mutate()}
              >
                <CalendarPlus className="size-4" />
                Gerar escala do mês
              </button>
            )}
            {competenceId && (
              <button
                className="scale-month-action"
                type="button"
                onClick={() => setExtraOpen(true)}
              >
                <Plus className="size-4" />
                Plantão extra
              </button>
            )}
            {competenceId && !published && (
              <button
                className="scale-month-primary"
                disabled={publish.isPending}
                type="button"
                onClick={() => publish.mutate()}
              >
                <Check className="size-4" />
                Publicar mês
              </button>
            )}
          </div>
        </div>
        {house && !house.configuracaoId && (
          <p className="mt-3 rounded-lg bg-[var(--scale-amber-soft)] p-3 text-sm">
            Configure a modalidade, os horários e o valor padrão antes de gerar o mês.
          </p>
        )}
        {error && (
          <p className="mt-3 text-sm text-[var(--scale-red)]" role="alert">
            {getApiErrorMessage(error, 'Não foi possível carregar a gestão mensal.')}
          </p>
        )}
      </section>
      {selected.length > 0 && (
        <section className="scale-month-selection">
          <strong>{selected.length} plantão(ões) selecionado(s)</strong>
          <button className="scale-month-primary" type="button" onClick={() => setAssignOpen(true)}>
            Aplicar profissional e condições
          </button>
          <button className="scale-month-action" type="button" onClick={() => setSelected([])}>
            Limpar
          </button>
        </section>
      )}
      <section className="scale-month-grid">
        {WEEKDAYS.map((day) => (
          <div key={day} className="scale-month-weekday">
            {day}
          </div>
        ))}
        {monthDays(month).map((day, index) => (
          <div key={day?.key ?? `blank-${index}`} className="scale-month-day" data-empty={!day}>
            {day && (
              <>
                <span className="scale-month-number">{day.day}</span>
                <div className="grid gap-1">
                  {(byDay.get(day.key) ?? []).map((item) => (
                    <SlotCard
                      key={`${item.espacoId}-${item.plantaoId ?? 'open'}`}
                      item={item}
                      selected={selected.includes(item.espacoId)}
                      toggle={() => toggle(item.espacoId)}
                      openDetails={() => setDetail(item)}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        ))}
      </section>
      {configOpen && house && (
        <ConfigForm casa={house} pagadores={allowedPayers} close={() => setConfigOpen(false)} />
      )}
      {assignOpen && house && (
        <AssignDialog
          close={() => {
            setAssignOpen(false);
            setSelected([]);
          }}
          defaultValue={house.valorPadrao ?? 0}
          defaultPayerId={house.pagadorPadraoId}
          payers={allowedPayers}
          professionals={professionals}
          published={published}
          selected={selected}
        />
      )}
      {extraOpen && competenceId && (
        <ExtraDialog
          close={() => setExtraOpen(false)}
          competenciaId={competenceId}
          published={published}
        />
      )}
      {detail && <SlotDetailDialog item={detail} close={() => setDetail(null)} />}
    </div>
  );
}
