import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Boxes,
  CalendarDays,
  ClipboardList,
  MapPin,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import { buscarPaciente, excluirPaciente } from './paciente-api';
import { PatientPhotoManager } from './PatientPhotoManager';
import { PatientMeasurementsPanel } from './PatientMeasurementsPanel';
import { PatientTransferRequestPanel } from './PatientTransferRequestPanel';
import { ProntuarioTemplateManager } from '@/modules/prontuarios/ProntuarioTemplateManager';

const prontuarioNames = {
  tipo1: 'Tipo 1 - Companhia',
  tipo2: 'Tipo 2 - Atividades diarias',
  tipo3: 'Tipo 3 - Cuidado intensivo',
};

export function PacienteDetailPage() {
  const { id } = useParams();
  const usuario = useAuthStore((state) => state.usuario);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['paciente', id],
    queryFn: () => buscarPaciente(id!),
    enabled: Boolean(id),
  });
  const remove = useMutation({
    mutationFn: () => excluirPaciente(id!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['pacientes'] });
      navigate('/pacientes', { replace: true });
    },
  });
  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo !== 'familia') return <Navigate replace to="/painel" />;
  const error = query.error
    ? getApiErrorMessage(query.error, 'Nao foi possivel carregar o cliente assistido.')
    : undefined;
  const patient = query.data;

  function confirmDelete() {
    if (window.confirm('Excluir este cliente assistido? O historico sera preservado.'))
      remove.mutate();
  }

  if (error)
    return (
      <p className="text-danger" role="alert">
        {error}
      </p>
    );
  if (!patient) return <p className="text-text-muted">Carregando cadastro...</p>;
  return (
    <div className="grid gap-7">
      <header className="grid gap-4 border-b border-border pb-5">
        <Link
          className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
          to="/pacientes"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Clientes assistidos
        </Link>
        <div className="grid gap-5 md:grid-cols-[auto_1fr] md:items-end">
          <PatientPhotoManager paciente={patient} />
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-medium uppercase text-primary">Cliente assistido</p>
              <h2 className="mt-2 text-3xl font-semibold">{patient.nomeCompleto}</h2>
              <p className="mt-2 flex items-center gap-2 text-sm text-text-muted">
                <MapPin aria-hidden="true" className="size-4" />
                {patient.cidade}/{patient.uf}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link to={`/pacientes/${patient.id}/calendario`}>
                  <CalendarDays aria-hidden="true" className="size-4" />
                  Calendário
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to={`/pacientes/${patient.id}/materiais`}>
                  <Boxes aria-hidden="true" className="size-4" />
                  Materiais
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to={`/pacientes/${patient.id}/historico`}>
                  <ClipboardList aria-hidden="true" className="size-4" />
                  Historico
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to={`/pacientes/${patient.id}/editar`}>
                  <Pencil aria-hidden="true" className="size-4" />
                  Editar
                </Link>
              </Button>
              <Button disabled={remove.isPending} variant="danger" onClick={confirmDelete}>
                <Trash2 aria-hidden="true" className="size-4" />
                Excluir
              </Button>
            </div>
          </div>
        </div>
      </header>
      <section className="grid gap-4 md:grid-cols-3">
        <div>
          <h3 className="text-sm text-text-muted">Identificacao</h3>
          <p className="mt-2 font-medium">CPF {patient.cpf}</p>
          <p className="mt-1 text-sm">RG {patient.rg}</p>
          <p className="mt-1 text-sm">
            Nascimento: {new Date(`${patient.dataNascimento}T00:00:00`).toLocaleDateString('pt-BR')}
          </p>
        </div>
        <div>
          <h3 className="text-sm text-text-muted">Prontuario</h3>
          <p className="mt-2 font-medium">{prontuarioNames[patient.tipoProntuario]}</p>
          {patient.imc !== null && <p className="mt-1 text-sm">IMC: {patient.imc.toFixed(2)}</p>}
        </div>
        <div>
          <h3 className="text-sm text-text-muted">Responsavel</h3>
          <p className="mt-2 font-medium">{patient.responsavelNome}</p>
          <p className="mt-1 text-sm">{patient.responsavelParentesco}</p>
        </div>
      </section>
      <section className="grid gap-3 border-y border-border py-5">
        <h3 className="font-semibold">Necessidades de cuidado</h3>
        <p className="leading-7">{patient.motivoCuidado}</p>
        {patient.diagnostico && (
          <p className="text-sm">
            <strong>Diagnostico:</strong> {patient.diagnostico}
          </p>
        )}
        {patient.alergias && (
          <p className="text-sm">
            <strong>Alergias:</strong> {patient.alergias}
          </p>
        )}
        {patient.medicamentosUso && (
          <p className="text-sm">
            <strong>Medicamentos:</strong> {patient.medicamentosUso}
          </p>
        )}
      </section>
      <PatientMeasurementsPanel pacienteId={patient.id} />
      <ProntuarioTemplateManager pacienteId={patient.id} />
      <PatientTransferRequestPanel pacienteId={patient.id} />
      <section className="grid gap-3">
        <h3 className="font-semibold">Endereco</h3>
        <p>
          {patient.logradouro}, {patient.numero}
          {patient.complemento ? ` - ${patient.complemento}` : ''}
          <br />
          {patient.bairro}, {patient.cidade}/{patient.uf} · CEP {patient.cep}
        </p>
        <p className="text-xs text-text-muted">
          Coordenadas armazenadas: {patient.latitude.toFixed(6)}, {patient.longitude.toFixed(6)}
        </p>
      </section>
    </div>
  );
}
