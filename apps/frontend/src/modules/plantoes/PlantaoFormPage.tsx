import type { CriarPlantaoBody, ProfissionalPublico } from '@quero-cuidar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CalendarPlus } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { listarPacientes } from '@/modules/pacientes/paciente-api';
import { useAuthStore } from '@/stores/auth-store';
import { criarPlantao } from './plantao-api';
import { ProfessionalPicker } from './ProfessionalPicker';

interface FormState {
  pacienteId: string;
  tipoSolicitacao: CriarPlantaoBody['tipoSolicitacao'];
  modoEscala: CriarPlantaoBody['modoEscala'];
  profissionalId: string;
  inicio: string;
  fim: string;
  valorBruto: string;
  aceitarRiscoTrabalhista: boolean;
}

function toApiDate(value: string) {
  return new Date(value).toISOString();
}

function durationHours(inicio: string, fim: string) {
  if (!inicio || !fim) return 0;
  return (new Date(fim).getTime() - new Date(inicio).getTime()) / 3_600_000;
}

// eslint-disable-next-line complexity
export function PlantaoFormPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const pacienteInicial = searchParams.get('pacienteId') ?? '';
  const espacoEscalaId = searchParams.get('espacoId') ?? '';
  const inicioInicial = searchParams.get('inicio') ?? '';
  const fimInicial = searchParams.get('fim') ?? '';
  const valorInicial = searchParams.get('valor') ?? '';
  const solicitacaoInicial =
    searchParams.get('tipo') === 'convite_direto' ? 'convite_direto' : 'demanda_aberta';
  const patientsQuery = useQuery({ queryKey: ['pacientes'], queryFn: listarPacientes });
  const [form, setForm] = useState<FormState>({
    pacienteId: pacienteInicial,
    tipoSolicitacao: solicitacaoInicial,
    modoEscala: 'livre',
    profissionalId: '',
    inicio: inicioInicial,
    fim: fimInicial,
    valorBruto: valorInicial,
    aceitarRiscoTrabalhista: false,
  });
  const [selectedProfessional, setSelectedProfessional] = useState<ProfissionalPublico | null>(
    null,
  );
  const mutation = useMutation({
    mutationFn: criarPlantao,
    onSuccess: async (plantao) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['calendario'], refetchType: 'none' }),
        queryClient.invalidateQueries({ queryKey: ['plantoes'], refetchType: 'none' }),
      ]);
      navigate(`/plantoes/${plantao.id}`);
    },
  });

  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo !== 'familia') return <Navigate replace to="/painel" />;

  const patients = patientsQuery.data ?? [];
  const duracao = durationHours(form.inicio, form.fim);
  const exigeAceite = duracao > 12;
  const error = mutation.error
    ? getApiErrorMessage(mutation.error, 'Nao foi possivel criar o plantao.')
    : undefined;

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updatePatient(pacienteId: string) {
    setSelectedProfessional(null);
    setForm((current) => ({ ...current, pacienteId, profissionalId: '' }));
  }

  function updateRequestType(tipoSolicitacao: CriarPlantaoBody['tipoSolicitacao']) {
    if (tipoSolicitacao !== 'convite_direto') setSelectedProfessional(null);
    setForm((current) => ({
      ...current,
      tipoSolicitacao,
      profissionalId: tipoSolicitacao === 'convite_direto' ? current.profissionalId : '',
    }));
  }

  function selectProfessional(profissional: ProfissionalPublico | null) {
    setSelectedProfessional(profissional);
    update('profissionalId', profissional?.usuarioId ?? '');
  }

  function updateSchedule(key: 'inicio' | 'fim', value: string) {
    setSelectedProfessional(null);
    setForm((current) => ({ ...current, [key]: value, profissionalId: '' }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: CriarPlantaoBody = {
      pacienteId: form.pacienteId,
      ...(espacoEscalaId ? { espacoEscalaId } : {}),
      tipoSolicitacao: form.tipoSolicitacao,
      modoEscala: form.modoEscala,
      inicio: toApiDate(form.inicio),
      fim: toApiDate(form.fim),
      valorBruto: Number(form.valorBruto),
      aceitarRiscoTrabalhista: form.aceitarRiscoTrabalhista,
      ...(form.tipoSolicitacao === 'convite_direto' ? { profissionalId: form.profissionalId } : {}),
    };
    mutation.mutate(payload);
  }

  return (
    <div className="grid gap-6">
      <header className="border-b border-border pb-5">
        <p className="text-sm font-medium uppercase text-primary">Escala</p>
        <h2 className="mt-2 text-3xl font-semibold leading-tight">
          {espacoEscalaId ? 'Escalar profissional' : 'Novo plantao'}
        </h2>
        <p className="mt-2 max-w-3xl text-text-muted">
          {espacoEscalaId
            ? 'Preencha o espaço planejado convidando alguém ou publicando a oportunidade.'
            : 'Crie uma demanda aberta ou um convite direto preservando a escolha final da familia.'}
        </p>
      </header>
      {patientsQuery.isLoading && <p className="text-text-muted">Carregando assistidos...</p>}
      {!patientsQuery.isLoading && patients.length === 0 && (
        <section className="grid justify-items-start gap-4 border-y border-border py-8">
          <CalendarPlus aria-hidden="true" className="size-8 text-primary" />
          <div>
            <h3 className="font-semibold">Cadastre uma pessoa assistida</h3>
            <p className="mt-1 text-sm text-text-muted">
              O plantao precisa estar vinculado ao cadastro de quem recebera o cuidado.
            </p>
          </div>
          <Button asChild>
            <Link to="/pacientes/novo">Cadastrar assistido</Link>
          </Button>
        </section>
      )}
      {patients.length > 0 && (
        <form className="grid max-w-3xl gap-5" onSubmit={handleSubmit}>
          <label className="grid gap-2">
            <span className="text-sm font-medium">Pessoa assistida</span>
            <select
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              disabled={Boolean(espacoEscalaId)}
              required
              value={form.pacienteId}
              onChange={(event) => updatePatient(event.target.value)}
            >
              <option value="">Selecione</option>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.nomeCompleto}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2">
              <span className="text-sm font-medium">Tipo de solicitacao</span>
              <select
                className="min-h-11 rounded-md border border-border bg-bg px-3"
                value={form.tipoSolicitacao}
                onChange={(event) =>
                  updateRequestType(event.target.value as CriarPlantaoBody['tipoSolicitacao'])
                }
              >
                <option value="demanda_aberta">Demanda aberta</option>
                <option value="convite_direto">Convite direto</option>
              </select>
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">Modo de escala</span>
              <select
                className="min-h-11 rounded-md border border-border bg-bg px-3"
                value={form.modoEscala}
                onChange={(event) =>
                  update('modoEscala', event.target.value as CriarPlantaoBody['modoEscala'])
                }
              >
                <option value="livre">Livre</option>
                <option value="inteligente">Inteligente</option>
                <option value="rapida">Rapida</option>
                <option value="customizada">Customizada</option>
              </select>
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2">
              <span className="text-sm font-medium">Inicio</span>
              <input
                className="min-h-11 rounded-md border border-border bg-bg px-3"
                disabled={Boolean(espacoEscalaId)}
                required
                type="datetime-local"
                value={form.inicio}
                onChange={(event) => updateSchedule('inicio', event.target.value)}
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">Fim</span>
              <input
                className="min-h-11 rounded-md border border-border bg-bg px-3"
                disabled={Boolean(espacoEscalaId)}
                required
                type="datetime-local"
                value={form.fim}
                onChange={(event) => updateSchedule('fim', event.target.value)}
              />
            </label>
          </div>
          {form.tipoSolicitacao === 'convite_direto' && (
            <ProfessionalPicker
              fim={form.fim}
              inicio={form.inicio}
              pacienteId={form.pacienteId}
              value={selectedProfessional}
              onChange={selectProfessional}
            />
          )}
          <label className="grid gap-2">
            <span className="text-sm font-medium">Valor bruto</span>
            <input
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              min="1"
              required
              step="0.01"
              type="number"
              value={form.valorBruto}
              onChange={(event) => update('valorBruto', event.target.value)}
            />
          </label>
          {exigeAceite && (
            <label className="flex items-start gap-3 rounded-md border border-warning/30 bg-warning/10 p-4">
              <input
                className="mt-1"
                type="checkbox"
                checked={form.aceitarRiscoTrabalhista}
                onChange={(event) => update('aceitarRiscoTrabalhista', event.target.checked)}
              />
              <span className="text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <AlertTriangle aria-hidden="true" className="size-4" />
                  Aceite de alerta trabalhista
                </span>
                <span className="mt-1 block text-text-muted">
                  Plantoes acima de 12h exigem registro explicito de ciencia da familia.
                </span>
              </span>
            </label>
          )}
          {error && (
            <p
              className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
              role="alert"
            >
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button
              disabled={
                mutation.isPending ||
                (exigeAceite && !form.aceitarRiscoTrabalhista) ||
                (form.tipoSolicitacao === 'convite_direto' && !form.profissionalId)
              }
            >
              {espacoEscalaId ? 'Preencher espaço' : 'Criar plantao'}
            </Button>
            <Button asChild variant="ghost">
              <Link to={form.pacienteId ? `/pacientes/${form.pacienteId}/calendario` : '/plantoes'}>
                Cancelar
              </Link>
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
