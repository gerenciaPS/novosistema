import { zodResolver } from '@hookform/resolvers/zod';
import {
  SalvarPerfilFamiliaBodySchema,
  type SalvarPerfilFamiliaBody,
  type SalvarPerfilFamiliaInput,
} from '@quero-cuidar/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, UserRoundCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, type FieldErrors, type FieldPath } from 'react-hook-form';
import { Navigate, useNavigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { refreshSession } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { AddressFields, ContactFields, PersonalFields } from './PerfilFamiliaFields';
import { buscarCep, getPerfil, salvarPerfilFamilia } from './perfil-api';

const steps = [
  {
    title: 'Dados pessoais',
    fields: ['nomeCompleto', 'cpf', 'rg', 'dataNascimento', 'telefone'],
  },
  {
    title: 'Endereco',
    fields: ['cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf'],
  },
  {
    title: 'Contatos',
    fields: [
      'nomePai',
      'nomeMae',
      'contatoEmergencia1Nome',
      'contatoEmergencia1Telefone',
      'contatoEmergencia2Nome',
      'contatoEmergencia2Telefone',
      'comoFicouSabendo',
    ],
  },
] satisfies Array<{ title: string; fields: Array<FieldPath<SalvarPerfilFamiliaInput>> }>;

const defaults: SalvarPerfilFamiliaInput = {
  nomeCompleto: '',
  cpf: '',
  rg: '',
  dataNascimento: '',
  telefone: '',
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
  nomePai: '',
  nomeMae: '',
  contatoEmergencia1Nome: '',
  contatoEmergencia1Telefone: '',
  contatoEmergencia2Nome: '',
  contatoEmergencia2Telefone: '',
  comoFicouSabendo: 'indicacao',
};

type PerfilForm = ReturnType<
  typeof useForm<SalvarPerfilFamiliaInput, unknown, SalvarPerfilFamiliaBody>
>;

function StepContent({
  step,
  form,
  showErrors,
  cepFeedback,
  cepLoading,
}: {
  step: number;
  form: PerfilForm;
  showErrors: boolean;
  cepFeedback?: string;
  cepLoading: boolean;
}) {
  const props = {
    register: form.register,
    errors: showErrors ? form.formState.errors : {},
  };
  if (step === 0) return <PersonalFields {...props} />;
  if (step === 1) {
    return <AddressFields {...props} cepFeedback={cepFeedback} cepLoading={cepLoading} />;
  }
  return <ContactFields {...props} />;
}

function resetLoadedProfile(
  form: PerfilForm,
  perfil: Awaited<ReturnType<typeof getPerfil>> | undefined,
) {
  if (!perfil || !('nomePai' in perfil) || form.formState.isDirty) return;
  form.reset(perfil);
}

function apiFeedback(error: Error | null, fallback: string) {
  return error ? getApiErrorMessage(error, fallback) : undefined;
}

export function PerfilFamiliaPage() {
  const [step, setStep] = useState(0);
  const [attemptedStep, setAttemptedStep] = useState<number | null>(null);
  const usuario = useAuthStore((state) => state.usuario);
  const navigate = useNavigate();
  const form = useForm<SalvarPerfilFamiliaInput, unknown, SalvarPerfilFamiliaBody>({
    resolver: zodResolver(SalvarPerfilFamiliaBodySchema),
    defaultValues: defaults,
    mode: 'onTouched',
  });
  const perfilQuery = useQuery({
    queryKey: ['perfil'],
    queryFn: getPerfil,
    enabled: usuario?.tipo === 'familia',
  });
  useEffect(() => {
    resetLoadedProfile(form, perfilQuery.data);
  }, [form, perfilQuery.data]);
  const cep = form.watch('cep').replace(/\D/g, '');
  const cepQuery = useQuery({
    queryKey: ['endereco-cep', cep],
    queryFn: () => buscarCep(cep),
    enabled: cep.length === 8,
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });

  useEffect(() => {
    if (!cepQuery.data) return;
    form.setValue('logradouro', cepQuery.data.logradouro, { shouldValidate: true });
    form.setValue('bairro', cepQuery.data.bairro, { shouldValidate: true });
    form.setValue('cidade', cepQuery.data.cidade, { shouldValidate: true });
    form.setValue('uf', cepQuery.data.uf, { shouldValidate: true });
  }, [cepQuery.data, form]);
  const mutation = useMutation({
    mutationFn: salvarPerfilFamilia,
    onSuccess: async () => {
      await refreshSession();
      navigate('/painel', { replace: true, state: { notice: 'Perfil familiar concluido.' } });
    },
  });

  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo !== 'familia') return <Navigate replace to="/painel" />;

  async function nextStep() {
    const currentStep = steps[step];
    if (!currentStep) return;
    setAttemptedStep(step);
    if (await form.trigger(currentStep.fields)) {
      form.clearErrors();
      setAttemptedStep(null);
      setStep((current) => current + 1);
    }
  }

  function showInvalidStep(errors: FieldErrors<SalvarPerfilFamiliaInput>) {
    const invalidStep = steps.findIndex((item) => item.fields.some((field) => field in errors));
    const targetStep = invalidStep >= 0 ? invalidStep : step;
    setAttemptedStep(targetStep);
    setStep(targetStep);
  }

  const errorMessage = apiFeedback(mutation.error, 'Nao foi possivel salvar o perfil.');
  const cepFeedback = apiFeedback(cepQuery.error, 'Nao foi possivel localizar este CEP.');
  const perfilFeedback = apiFeedback(
    perfilQuery.error,
    'Nao foi possivel carregar o perfil atual.',
  );

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <header className="grid gap-2">
        <p className="text-sm font-medium uppercase text-primary">Cadastro familiar</p>
        <h2 className="text-3xl font-semibold leading-tight">Complete seu perfil</h2>
        <p className="leading-7 text-text-muted">
          Etapa {step + 1} de 3: {steps[step]?.title}
        </p>
      </header>

      <ol
        className="grid grid-cols-3 border-y border-border py-3"
        aria-label="Progresso do cadastro"
      >
        {steps.map((item, index) => (
          <li
            className={`text-center text-sm ${index <= step ? 'font-medium text-primary' : 'text-text-muted'}`}
            key={item.title}
          >
            <span className="block">
              {index < step ? <Check aria-hidden="true" className="mx-auto size-5" /> : index + 1}
            </span>
            <span className="mt-1 hidden sm:block">{item.title}</span>
          </li>
        ))}
      </ol>

      <form
        className="grid gap-6"
        onSubmit={form.handleSubmit(
          (input) => mutation.mutate(input),
          showInvalidStep,
        )}
      >
        {perfilFeedback && (
          <p
            className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            role="alert"
          >
            {perfilFeedback}
          </p>
        )}
        <StepContent
          cepFeedback={cepFeedback}
          cepLoading={cepQuery.isFetching}
          form={form}
          showErrors={attemptedStep === step}
          step={step}
        />
        {errorMessage && (
          <p
            className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            role="alert"
          >
            {errorMessage}
          </p>
        )}
        <div className="sticky bottom-0 flex gap-3 border-t border-border bg-bg py-4">
          {step > 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setAttemptedStep(null);
                setStep((current) => current - 1);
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
              <UserRoundCheck aria-hidden="true" className="size-4" />
              {mutation.isPending ? 'Salvando...' : 'Concluir perfil'}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
