import type { CriarPacienteInput, TipoProntuario } from '@quero-cuidar/shared';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';

interface FieldsProps {
  errors: FieldErrors<CriarPacienteInput>;
  register: UseFormRegister<CriarPacienteInput>;
}

const inputClass =
  'min-h-11 w-full rounded-md border border-border bg-bg px-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-100';
const required = { required: 'Campo obrigatorio' } as const;

function ErrorText({ message }: { message?: string }) {
  return message ? <span className="text-sm text-danger">{message}</span> : null;
}

export function PatientCareFields({ errors, register, imc }: FieldsProps & { imc: number | null }) {
  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="sr-only">Saude e cuidado</legend>
      <label className="grid gap-2 font-medium sm:col-span-2">
        Motivo do cuidado
        <textarea
          className={`${inputClass} min-h-28 py-3`}
          {...register('motivoCuidado', required)}
        />
        <ErrorText message={errors.motivoCuidado?.message} />
      </label>
      <label className="grid gap-2 font-medium sm:col-span-2">
        Diagnostico <span className="font-normal text-text-muted">(opcional)</span>
        <textarea className={`${inputClass} min-h-20 py-3`} {...register('diagnostico')} />
      </label>
      <label className="grid gap-2 font-medium">
        Peso (kg) <span className="font-normal text-text-muted">(opcional)</span>
        <input
          className={inputClass}
          inputMode="decimal"
          step="0.01"
          type="number"
          {...register('peso')}
        />
      </label>
      <label className="grid gap-2 font-medium">
        Altura (m) <span className="font-normal text-text-muted">(opcional)</span>
        <input
          className={inputClass}
          inputMode="decimal"
          step="0.01"
          type="number"
          {...register('altura')}
        />
      </label>
      <div className="rounded-md border border-border bg-bg-elevated p-4 sm:col-span-2">
        <span className="text-sm text-text-muted">IMC calculado</span>
        <p className="mt-1 text-xl font-semibold">
          {imc === null ? 'Informe peso e altura' : imc.toFixed(2)}
        </p>
      </div>
      <label className="grid gap-2 font-medium">
        Plano de saude <span className="font-normal text-text-muted">(opcional)</span>
        <input className={inputClass} {...register('planoSaude')} />
      </label>
      <label className="grid gap-2 font-medium">
        Medico assistente <span className="font-normal text-text-muted">(opcional)</span>
        <input className={inputClass} {...register('medicoAssistente')} />
      </label>
      <label className="grid gap-2 font-medium sm:col-span-2">
        Alergias <span className="font-normal text-text-muted">(opcional)</span>
        <textarea className={`${inputClass} min-h-20 py-3`} {...register('alergias')} />
      </label>
      <label className="grid gap-2 font-medium sm:col-span-2">
        Medicamentos em uso <span className="font-normal text-text-muted">(opcional)</span>
        <textarea className={`${inputClass} min-h-20 py-3`} {...register('medicamentosUso')} />
      </label>
    </fieldset>
  );
}

const prontuarioNames: Record<TipoProntuario, string> = {
  tipo1: 'Tipo 1 - Companhia e observacao',
  tipo2: 'Tipo 2 - Apoio nas atividades diarias',
  tipo3: 'Tipo 3 - Cuidado intensivo ou tecnico',
};

export function PatientResponsibleFields({
  errors,
  register,
  suggestedType,
}: FieldsProps & { suggestedType: TipoProntuario }) {
  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="sr-only">Responsavel e contatos</legend>
      <label className="grid gap-2 font-medium">
        Nome do responsavel
        <input className={inputClass} {...register('responsavelNome', required)} />
        <ErrorText message={errors.responsavelNome?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        Parentesco ou vinculo
        <input className={inputClass} {...register('responsavelParentesco', required)} />
        <ErrorText message={errors.responsavelParentesco?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        Contato de emergencia
        <input className={inputClass} {...register('contatoEmergencia1Nome', required)} />
        <ErrorText message={errors.contatoEmergencia1Nome?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        Telefone do contato
        <input
          className={inputClass}
          inputMode="tel"
          {...register('contatoEmergencia1Telefone', required)}
        />
        <ErrorText message={errors.contatoEmergencia1Telefone?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        Segundo contato <span className="font-normal text-text-muted">(opcional)</span>
        <input className={inputClass} {...register('contatoEmergencia2Nome')} />
      </label>
      <label className="grid gap-2 font-medium">
        Telefone do segundo contato
        <input className={inputClass} inputMode="tel" {...register('contatoEmergencia2Telefone')} />
      </label>
      <div className="grid gap-3 border-t border-border pt-5 sm:col-span-2">
        <div>
          <h3 className="font-semibold">Tipo de prontuario</h3>
          <p className="mt-1 text-sm text-text-muted">
            Sugestao atual: {prontuarioNames[suggestedType]}.
          </p>
        </div>
        <label className="grid gap-2 font-medium">
          Escolha da familia
          <select className={inputClass} {...register('tipoProntuario')}>
            <option value="">Usar a sugestao do sistema</option>
            <option value="tipo1">{prontuarioNames.tipo1}</option>
            <option value="tipo2">{prontuarioNames.tipo2}</option>
            <option value="tipo3">{prontuarioNames.tipo3}</option>
          </select>
        </label>
      </div>
    </fieldset>
  );
}
