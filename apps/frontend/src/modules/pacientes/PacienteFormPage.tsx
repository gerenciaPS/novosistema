import { zodResolver } from '@hookform/resolvers/zod';
import {
  CriarPacienteBodySchema,
  calcularImc,
  sugerirTipoProntuario,
  type CriarPacienteBody,
  type CriarPacienteInput,
} from '@quero-cuidar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, type FieldErrors, type FieldPath } from 'react-hook-form';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import { buscarCep } from '../perfil/perfil-api';
import { PatientCareFields, PatientResponsibleFields } from './PacienteCareFields';
import { PatientAddressFields, PatientIdentificationFields } from './PacienteFormFields';
import { atualizarPaciente, buscarPaciente, criarPaciente } from './paciente-api';

function salvarPaciente(id: string | undefined, input: CriarPacienteBody) {
  return id ? atualizarPaciente(id, input) : criarPaciente(input);
}

function mensagemDeErro(error: Error | null, fallback: string) {
  return error ? getApiErrorMessage(error, fallback) : undefined;
}

const defaults: CriarPacienteInput = {
  nomeCompleto: '',
  cpf: '',
  rg: '',
  dataNascimento: '',
  sexo: '' as 'feminino',
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
  motivoCuidado: '',
  diagnostico: '',
  peso: '',
  altura: '',
  planoSaude: '',
  medicoAssistente: '',
  alergias: '',
  medicamentosUso: '',
  responsavelNome: '',
  responsavelParentesco: '',
  contatoEmergencia1Nome: '',
  contatoEmergencia1Telefone: '',
  contatoEmergencia2Nome: '',
  contatoEmergencia2Telefone: '',
  tipoProntuario: undefined,
};

const steps = [
  { title: 'Identificacao', fields: ['nomeCompleto', 'cpf', 'rg', 'dataNascimento', 'sexo'] },
  { title: 'Endereco', fields: ['cep', 'logradouro', 'numero', 'bairro', 'cidade', 'uf'] },
  { title: 'Saude e cuidado', fields: ['motivoCuidado'] },
  {
    title: 'Responsavel',
    fields: [
      'responsavelNome',
      'responsavelParentesco',
      'contatoEmergencia1Nome',
      'contatoEmergencia1Telefone',
    ],
  },
] satisfies Array<{ title: string; fields: Array<FieldPath<CriarPacienteInput>> }>;

type PatientForm = ReturnType<typeof useForm<CriarPacienteInput, unknown, CriarPacienteBody>>;

function StepContent({
  form,
  step,
  showErrors,
  cepLoading,
  cepFeedback,
}: {
  form: PatientForm;
  step: number;
  showErrors: boolean;
  cepLoading: boolean;
  cepFeedback?: string;
}) {
  const props = {
    errors: showErrors ? form.formState.errors : {},
    register: form.register,
  };
  if (step === 0) return <PatientIdentificationFields {...props} />;
  if (step === 1)
    return <PatientAddressFields {...props} cepFeedback={cepFeedback} cepLoading={cepLoading} />;
  if (step === 2) {
    const peso = Number(form.watch('peso'));
    const altura = Number(form.watch('altura'));
    return <PatientCareFields {...props} imc={calcularImc(peso, altura)} />;
  }
  const suggestedType = sugerirTipoProntuario({
    motivoCuidado: String(form.watch('motivoCuidado') ?? ''),
    diagnostico: String(form.watch('diagnostico') ?? ''),
    medicamentosUso: String(form.watch('medicamentosUso') ?? ''),
  });
  return <PatientResponsibleFields {...props} suggestedType={suggestedType} />;
}

export function PacienteFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const usuario = useAuthStore((state) => state.usuario);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [attemptedStep, setAttemptedStep] = useState<number | null>(null);
  const form = useForm<CriarPacienteInput, unknown, CriarPacienteBody>({
    resolver: zodResolver(CriarPacienteBodySchema),
    defaultValues: defaults,
    mode: 'onTouched',
  });
  const patientQuery = useQuery({
    queryKey: ['paciente', id],
    queryFn: () => buscarPaciente(id!),
    enabled: editing,
  });
  useEffect(() => {
    if (!patientQuery.data || form.formState.isDirty) return;
    const patient = patientQuery.data;
    form.reset({
      ...patient,
      peso: patient.peso?.toString() ?? '',
      altura: patient.altura?.toString() ?? '',
    });
  }, [form, patientQuery.data]);
  const cep = String(form.watch('cep') ?? '').replace(/\D/g, '');
  const cepQuery = useQuery({
    queryKey: ['endereco-cep', cep],
    queryFn: () => buscarCep(cep),
    enabled: cep.length === 8,
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
  useEffect(() => {
    if (!cepQuery.data) return;
    form.setValue('logradouro', cepQuery.data.logradouro);
    form.setValue('bairro', cepQuery.data.bairro);
    form.setValue('cidade', cepQuery.data.cidade);
    form.setValue('uf', cepQuery.data.uf);
  }, [cepQuery.data, form]);
  const mutation = useMutation({
    mutationFn: (input: CriarPacienteBody) => salvarPaciente(id, input),
    onSuccess: async (patient) => {
      await queryClient.invalidateQueries({ queryKey: ['pacientes'] });
      navigate(`/pacientes/${patient.id}`, { replace: true });
    },
  });

  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo !== 'familia') return <Navigate replace to="/painel" />;

  async function nextStep() {
    const current = steps[step];
    setAttemptedStep(step);
    if (current && (await form.trigger(current.fields))) {
      form.clearErrors();
      setAttemptedStep(null);
      setStep((value) => value + 1);
    }
  }

  function showInvalidStep(errors: FieldErrors<CriarPacienteInput>) {
    const invalidStep = steps.findIndex((item) => item.fields.some((field) => field in errors));
    const targetStep = invalidStep >= 0 ? invalidStep : step;
    setAttemptedStep(targetStep);
    setStep(targetStep);
  }

  const operationError = mensagemDeErro(
    mutation.error,
    'Nao foi possivel salvar o cliente assistido.',
  );
  const loadingError = mensagemDeErro(patientQuery.error, 'Nao foi possivel carregar o cadastro.');
  const cepFeedback = mensagemDeErro(cepQuery.error, 'Nao foi possivel localizar este CEP.');

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <header className="grid gap-2">
        <Link
          className="text-sm font-medium text-primary hover:underline"
          to={id ? `/pacientes/${id}` : '/pacientes'}
        >
          Voltar para clientes assistidos
        </Link>
        <p className="text-sm font-medium uppercase text-primary">Cliente assistido</p>
        <h2 className="text-3xl font-semibold leading-tight">
          {editing ? 'Editar cadastro' : 'Cadastrar pessoa assistida'}
        </h2>
        <p className="text-text-muted">
          Etapa {step + 1} de {steps.length}: {steps[step]?.title}
        </p>
      </header>
      <ol
        className="grid grid-cols-4 border-y border-border py-3"
        aria-label="Progresso do cadastro"
      >
        {steps.map((item, index) => (
          <li
            className={
              index <= step
                ? 'text-center text-sm font-medium text-primary'
                : 'text-center text-sm text-text-muted'
            }
            key={item.title}
          >
            {index < step ? <Check aria-hidden="true" className="mx-auto size-5" /> : index + 1}
            <span className="mt-1 hidden sm:block">{item.title}</span>
          </li>
        ))}
      </ol>
      {loadingError && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {loadingError}
        </p>
      )}
      <form
        className="grid gap-6"
        onSubmit={form.handleSubmit(
          (input) => mutation.mutate(input),
          showInvalidStep,
        )}
      >
        <StepContent
          cepFeedback={cepFeedback}
          cepLoading={cepQuery.isFetching}
          form={form}
          showErrors={attemptedStep === step}
          step={step}
        />
        {operationError && (
          <p
            className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            role="alert"
          >
            {operationError}
          </p>
        )}
        <div className="sticky bottom-0 flex gap-3 border-t border-border bg-bg py-4">
          {step > 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setAttemptedStep(null);
                setStep((value) => value - 1);
              }}
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              Voltar
            </Button>
          )}
          {step < steps.length - 1 ? (
            <Button
              key="continue"
              className="ml-auto"
              type="button"
              onClick={(event) => {
                event.preventDefault();
                void nextStep();
              }}
            >
              Continuar
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          ) : (
            <Button
              key="submit"
              className="ml-auto"
              disabled={mutation.isPending}
              type="submit"
            >
              <Save aria-hidden="true" className="size-4" />
              {mutation.isPending ? 'Salvando...' : 'Salvar cadastro'}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
