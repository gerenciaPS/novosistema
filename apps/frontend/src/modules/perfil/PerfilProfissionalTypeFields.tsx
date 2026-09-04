import { BriefcaseBusiness, CalendarDays, Stethoscope } from 'lucide-react';
import type { FieldErrors, UseFormRegister, UseFormWatch } from 'react-hook-form';

import type { ProfissionalFormValues } from './PerfilProfissionalFields';

interface FieldsProps {
  errors: FieldErrors<ProfissionalFormValues>;
  register: UseFormRegister<ProfissionalFormValues>;
}

const inputClass =
  'min-h-11 w-full rounded-md border border-border bg-bg px-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-100';
const required = { required: 'Campo obrigatorio' } as const;

function ErrorText({ message }: { message?: string }) {
  return message ? <span className="text-sm text-danger">{message}</span> : null;
}

const roleLabels: Record<string, string> = {
  cuidador: 'Cuidador(a)',
  tecnico: 'Tecnico(a) de enfermagem',
  enfermeiro: 'Enfermeiro(a)',
};

const assistantCouncils: Record<string, string> = {
  medico: 'CRM',
  fisioterapeuta: 'CREFITO',
  terapeuta_ocupacional: 'CREFITO',
  psicologo: 'CRP',
  nutricionista: 'CRN',
  fonoaudiologo: 'CREFONO',
};

function RegistrationFields({ errors, register }: FieldsProps) {
  return (
    <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
      <label className="grid gap-2 font-medium">
        Numero do registro
        <input className={inputClass} {...register('registroProfissional', required)} />
        <ErrorText message={errors.registroProfissional?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        UF do conselho
        <input className={inputClass} maxLength={2} {...register('ufConselho', required)} />
        <ErrorText message={errors.ufConselho?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        Categoria do registro
        <input
          className={inputClass}
          placeholder="Ex.: Enfermeiro, tecnico"
          {...register('categoriaRegistro', required)}
        />
        <ErrorText message={errors.categoriaRegistro?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        Situacao do registro
        <select className={inputClass} {...register('situacaoRegistro', required)}>
          <option value="ativo">Ativo</option>
          <option value="provisorio">Provisorio</option>
          <option value="vencido">Vencido</option>
          <option value="suspenso">Suspenso</option>
          <option value="outro">Outra situacao</option>
        </select>
      </label>
      <label className="grid gap-2 font-medium sm:col-span-2">
        Validade do registro <span className="font-normal text-text-muted">(quando houver)</span>
        <input className={inputClass} type="date" {...register('validadeRegistro')} />
      </label>
    </div>
  );
}

function CategoryCards({ isPlantao }: { isPlantao: boolean }) {
  const selected = 'border-primary bg-primary-50';
  const unselected = 'border-border bg-bg-elevated opacity-60';
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className={`grid gap-3 rounded-md border p-4 ${isPlantao ? selected : unselected}`}>
        <CalendarDays aria-hidden="true" className="size-5 text-primary" />
        <div>
          <h3 className="font-semibold">Profissional do cuidado</h3>
          <p className="mt-1 text-sm text-text-muted">Participa de escalas e plantoes regulares.</p>
        </div>
      </div>
      <div className={`grid gap-3 rounded-md border p-4 ${isPlantao ? unselected : selected}`}>
        <Stethoscope aria-hidden="true" className="size-5 text-primary" />
        <div>
          <h3 className="font-semibold">Profissional assistente</h3>
          <p className="mt-1 text-sm text-text-muted">
            Integra a equipe multidisciplinar e nao participa da escala regular.
          </p>
        </div>
      </div>
    </div>
  );
}

function PlantaoTypeDetails({ tipo }: { tipo: string }) {
  return (
    <>
      <div className="flex min-h-16 items-center gap-3 rounded-md border border-border bg-bg-elevated p-4">
        <BriefcaseBusiness aria-hidden="true" className="size-5 text-primary" />
        <div>
          <span className="text-sm text-text-muted">Tipo selecionado na criacao da conta</span>
          <p className="font-semibold">{roleLabels[tipo]}</p>
        </div>
      </div>
      {tipo === 'cuidador' && (
        <p className="rounded-md border border-border bg-bg-elevated p-4 text-sm text-text-muted">
          O COREN nao e exigido para cuidador. Formacao, cursos, certificados, experiencia e
          referencias serao solicitados nas proximas etapas.
        </p>
      )}
    </>
  );
}

interface AssistantTypeProps extends FieldsProps {
  conselho: string;
  profissao: string;
}

function AssistantTypeDetails({ conselho, errors, profissao, register }: AssistantTypeProps) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 font-medium">
          Profissao
          <select className={inputClass} {...register('profissaoAssistente', required)}>
            <option value="">Selecione</option>
            <option value="medico">Medico(a)</option>
            <option value="fisioterapeuta">Fisioterapeuta</option>
            <option value="terapeuta_ocupacional">Terapeuta ocupacional</option>
            <option value="psicologo">Psicologo(a)</option>
            <option value="nutricionista">Nutricionista</option>
            <option value="fonoaudiologo">Fonoaudiologo(a)</option>
            <option value="gerontologo">Gerontologo(a)</option>
            <option value="outro">Outra profissao</option>
          </select>
          <ErrorText message={errors.profissaoAssistente?.message} />
        </label>
        {profissao === 'outro' && (
          <label className="grid gap-2 font-medium">
            Qual profissao?
            <input className={inputClass} {...register('outraProfissao', required)} />
            <ErrorText message={errors.outraProfissao?.message} />
          </label>
        )}
        <label className="grid gap-2 font-medium sm:col-span-2">
          Especialidade ou area de atuacao
          <input className={inputClass} {...register('especialidade', required)} />
          <ErrorText message={errors.especialidade?.message} />
        </label>
        <label className="grid gap-2 font-medium sm:col-span-2">
          Conselho profissional
          <select className={inputClass} {...register('conselho', required)}>
            <option value="SEM_CONSELHO">Nao se aplica</option>
            <option value="CRM">CRM</option>
            <option value="CREFITO">CREFITO</option>
            <option value="CRP">CRP</option>
            <option value="CRN">CRN</option>
            <option value="CREFONO">CREFONO</option>
            <option value="OUTRO">Outro conselho</option>
          </select>
          {assistantCouncils[profissao] && (
            <span className="text-sm text-text-muted">
              Conselho aplicavel: {assistantCouncils[profissao]}.
            </span>
          )}
          <ErrorText message={errors.conselho?.message} />
        </label>
      </div>
      {conselho !== 'SEM_CONSELHO' && <RegistrationFields errors={errors} register={register} />}
    </>
  );
}

interface TypeProps extends FieldsProps {
  tipo: string;
  watch: UseFormWatch<ProfissionalFormValues>;
}

export function ProfessionalTypeFields({ errors, register, tipo, watch }: TypeProps) {
  const profissao = watch('profissaoAssistente');
  const conselho = watch('conselho');
  const isPlantao = tipo !== 'assistente';
  return (
    <fieldset className="grid gap-5">
      <legend className="sr-only">Tipo profissional</legend>
      <CategoryCards isPlantao={isPlantao} />
      {isPlantao ? (
        <>
          <PlantaoTypeDetails tipo={tipo} />
          {(tipo === 'tecnico' || tipo === 'enfermeiro') && (
            <RegistrationFields errors={errors} register={register} />
          )}
        </>
      ) : (
        <AssistantTypeDetails
          conselho={conselho}
          errors={errors}
          profissao={profissao}
          register={register}
        />
      )}
    </fieldset>
  );
}
