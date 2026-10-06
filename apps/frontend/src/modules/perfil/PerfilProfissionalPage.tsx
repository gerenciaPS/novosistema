import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, FileCheck2, Save, UserRoundPen } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, type FieldPath } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import {
  ProfessionalAddressFields,
  ProfessionalPersonalFields,
  type ProfissionalFormValues,
} from './PerfilProfissionalFields';
import { ProfessionalTypeFields } from './PerfilProfissionalTypeFields';
import {
  ProfessionalActivityFields,
  ProfessionalExperienceFields,
} from './PerfilProfissionalExperienceFields';
import { buscarCep, getPerfil, salvarPerfilProfissional } from './perfil-api';
import {
  buildProfessionalInput,
  professionalProfileToFormValues,
  professionalError,
  profissionalDefaults,
} from './profissional-form';
import { ProfessionalVerificationSection } from './ProfessionalVerificationSection';

const steps: Array<{ title: string; fields: Array<FieldPath<ProfissionalFormValues>> }> = [
  { title: 'Atuacao profissional', fields: [] },
  { title: 'Dados pessoais', fields: ['nomeCompleto', 'cpf', 'rg', 'dataNascimento', 'telefone'] },
  { title: 'Endereco', fields: ['cep', 'logradouro', 'numero', 'bairro', 'cidade', 'uf'] },
  {
    title: 'Formacao e experiencia',
    fields: [
      'formacao',
      'experienciaAnos',
      'experienciaProfissional',
      'referencia1Nome',
      'referencia1Vinculo',
      'referencia1Telefone',
    ],
  },
  { title: 'Perfil e disponibilidade', fields: ['bio', 'modoTrabalho'] },
];

type ProfessionalForm = ReturnType<typeof useForm<ProfissionalFormValues>>;

interface StepContentProps {
  cepFeedback?: string;
  cepLoading: boolean;
  form: ProfessionalForm;
  step: number;
  tipo: string;
  email: string;
}

function ProfessionalStepContent(props: StepContentProps) {
  const fieldProps = { register: props.form.register, errors: props.form.formState.errors };
  if (props.step === 0) {
    return <ProfessionalTypeFields {...fieldProps} tipo={props.tipo} watch={props.form.watch} />;
  }
  if (props.step === 1) {
    return <ProfessionalPersonalFields {...fieldProps} email={props.email} />;
  }
  if (props.step === 2) {
    return (
      <ProfessionalAddressFields
        {...fieldProps}
        cepFeedback={props.cepFeedback}
        cepLoading={props.cepLoading}
      />
    );
  }
  if (props.step === 3) {
    return <ProfessionalExperienceFields {...fieldProps} tipo={props.tipo} />;
  }
  return <ProfessionalActivityFields {...fieldProps} tipo={props.tipo} />;
}

interface WizardFooterProps {
  pending: boolean;
  step: number;
  onBack: () => void;
  onNext: () => void;
}

function WizardFooter({ pending, step, onBack, onNext }: WizardFooterProps) {
  return (
    <div className="sticky bottom-0 flex gap-3 border-t border-border bg-bg py-4">
      {step > 0 && (
        <Button type="button" variant="outline" onClick={onBack}>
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
            onNext();
          }}
        >
          Continuar
          <ArrowRight aria-hidden="true" className="size-4" />
        </Button>
      ) : (
        <Button key="submit" className="ml-auto" disabled={pending} type="submit">
          <Save aria-hidden="true" className="size-4" />
          {pending ? 'Salvando...' : 'Salvar dados'}
        </Button>
      )}
    </div>
  );
}

function queryError(isError: boolean, error: Error | null, fallback: string) {
  return isError ? getApiErrorMessage(error, fallback) : undefined;
}

function getProfessionalProfile(profile: Awaited<ReturnType<typeof getPerfil>> | undefined) {
  return profile && 'pendencias' in profile ? profile : undefined;
}

function shouldShowVerification(complete: boolean, section: string) {
  return !complete || section === 'verificacao';
}

export function PerfilProfissionalPage() {
  const [step, setStep] = useState(0);
  const [section, setSection] = useState<'dados' | 'verificacao'>('dados');
  const [validationError, setValidationError] = useState<string>();
  const [savedMessage, setSavedMessage] = useState('');
  const usuario = useAuthStore((state) => state.usuario)!;
  const form = useForm<ProfissionalFormValues>({ defaultValues: profissionalDefaults });
  const existingQuery = useQuery({ queryKey: ['perfil'], queryFn: getPerfil });
  const cep = form.watch('cep').replace(/\D/g, '');
  const profissaoAssistente = form.watch('profissaoAssistente');
  const cepQuery = useQuery({
    queryKey: ['endereco-cep', cep],
    queryFn: () => buscarCep(cep),
    enabled: cep.length === 8,
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const mutation = useMutation({
    mutationFn: salvarPerfilProfissional,
    onSuccess: (profile) => {
      setSavedMessage('Dados profissionais atualizados com sucesso.');
      if (!profile.perfilCompleto) setSection('verificacao');
    },
  });

  useEffect(() => {
    if (!existingQuery.data || !('pendencias' in existingQuery.data)) return;
    form.reset(professionalProfileToFormValues(existingQuery.data));
  }, [existingQuery.data, form]);

  useEffect(() => {
    if (!cepQuery.data) return;
    form.setValue('logradouro', cepQuery.data.logradouro);
    form.setValue('bairro', cepQuery.data.bairro);
    form.setValue('cidade', cepQuery.data.cidade);
    form.setValue('uf', cepQuery.data.uf);
  }, [cepQuery.data, form]);

  useEffect(() => {
    const conselhos: Record<string, string> = {
      medico: 'CRM',
      fisioterapeuta: 'CREFITO',
      terapeuta_ocupacional: 'CREFITO',
      psicologo: 'CRP',
      nutricionista: 'CRN',
      fonoaudiologo: 'CREFONO',
      gerontologo: 'SEM_CONSELHO',
    };
    const conselho = conselhos[profissaoAssistente];
    if (conselho) form.setValue('conselho', conselho);
  }, [form, profissaoAssistente]);

  const profile = mutation.data ?? existingQuery.data;
  const professionalProfile = getProfessionalProfile(profile);
  const showVerification =
    professionalProfile && shouldShowVerification(professionalProfile.perfilCompleto, section);
  if (showVerification) {
    return (
      <ProfessionalVerificationSection
        perfil={professionalProfile}
        onEdit={() => setSection('dados')}
      />
    );
  }

  async function nextStep() {
    const current = steps[step];
    if (!current) return;
    const conditionalFields: Array<FieldPath<ProfissionalFormValues>> = [...current.fields];
    if (step === 0 && usuario.tipo === 'assistente') {
      conditionalFields.push('profissaoAssistente', 'especialidade', 'conselho');
      if (form.getValues('conselho') !== 'SEM_CONSELHO') {
        conditionalFields.push('registroProfissional', 'ufConselho');
      }
    }
    if (step === 0 && (usuario.tipo === 'tecnico' || usuario.tipo === 'enfermeiro')) {
      conditionalFields.push(
        'registroProfissional',
        'ufConselho',
        'categoriaRegistro',
        'situacaoRegistro',
      );
    }
    if (step === steps.length - 1 && usuario.tipo !== 'assistente') {
      conditionalFields.push('raioAtuacaoKm', 'inicio', 'fim');
    }
    if (!(await form.trigger(conditionalFields))) return;
    setStep((value) => value + 1);
  }

  function submit(values: ProfissionalFormValues) {
    setValidationError(undefined);
    const result = buildProfessionalInput(usuario.tipo, values);
    if (!result.success) {
      setValidationError(professionalError(result));
      return;
    }
    mutation.mutate(result.data);
  }

  const operationError =
    queryError(
      mutation.isError,
      mutation.error,
      'Nao foi possivel salvar os dados profissionais.',
    ) ?? validationError;
  const cepFeedback = queryError(
    cepQuery.isError,
    cepQuery.error,
    'Nao foi possivel localizar este CEP.',
  );

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <header className="grid gap-2">
        <p className="text-sm font-medium uppercase text-primary">
          {usuario.tipo === 'assistente'
            ? 'Cadastro da equipe multidisciplinar'
            : 'Cadastro de profissional do cuidado'}
        </p>
        <h2 className="text-3xl font-semibold leading-tight">
          {professionalProfile ? 'Editar dados profissionais' : 'Complete seus dados'}
        </h2>
        <p className="text-text-muted">
          Etapa {step + 1} de {steps.length}: {steps[step]?.title}
        </p>
      </header>
      {professionalProfile && (
        <div className="flex flex-wrap gap-2 border-y border-border py-3">
          <Button disabled>
            <UserRoundPen aria-hidden="true" className="size-4" />
            Dados profissionais
          </Button>
          <Button variant="outline" onClick={() => setSection('verificacao')}>
            <FileCheck2 aria-hidden="true" className="size-4" />
            Verificação e documentos
          </Button>
        </div>
      )}
      <ol className="grid grid-cols-5 border-y border-border py-3" aria-label="Progresso">
        {steps.map((item, index) => (
          <li
            className={
              index <= step
                ? 'text-center text-sm font-medium text-primary'
                : 'text-center text-sm text-text-muted'
            }
            key={item.title}
          >
            <span className="block">
              {index < step ? <Check aria-hidden="true" className="mx-auto size-5" /> : index + 1}
            </span>
            <span className="mt-1 hidden sm:block">{item.title}</span>
          </li>
        ))}
      </ol>
      <form className="grid gap-6" onSubmit={form.handleSubmit(submit)}>
        <ProfessionalStepContent
          cepFeedback={cepFeedback}
          cepLoading={cepQuery.isFetching}
          form={form}
          step={step}
          tipo={usuario.tipo}
          email={usuario.email}
        />
        {operationError && (
          <p
            className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            role="alert"
          >
            {operationError}
          </p>
        )}
        {savedMessage && !operationError && (
          <p
            className="rounded-md border border-success/30 bg-success/10 p-3 text-sm text-success"
            role="status"
          >
            {savedMessage}
          </p>
        )}
        <WizardFooter
          pending={mutation.isPending}
          step={step}
          onBack={() => setStep((value) => value - 1)}
          onNext={() => void nextStep()}
        />
      </form>
    </div>
  );
}
