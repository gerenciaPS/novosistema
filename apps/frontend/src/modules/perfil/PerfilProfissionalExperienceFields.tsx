import type { FieldErrors, UseFormRegister } from 'react-hook-form';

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

interface ExperienceProps extends FieldsProps {
  tipo: string;
}

export function ProfessionalExperienceFields({ errors, register, tipo }: ExperienceProps) {
  return (
    <fieldset className="grid gap-5">
      <legend className="sr-only">Formacao e experiencia</legend>
      <label className="grid gap-2 font-medium">
        Formacao profissional
        <textarea className={`${inputClass} min-h-24 py-3`} {...register('formacao', required)} />
        <ErrorText message={errors.formacao?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        Tempo de experiencia (anos)
        <input
          className={inputClass}
          min={0}
          type="number"
          {...register('experienciaAnos', required)}
        />
        <ErrorText message={errors.experienciaAnos?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        Experiencia profissional
        <textarea
          className={`${inputClass} min-h-28 py-3`}
          placeholder="Descreva suas principais atividades e responsabilidades."
          {...register('experienciaProfissional', required)}
        />
        <ErrorText message={errors.experienciaProfissional?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        Instituicoes ou pessoas para as quais ja trabalhou
        <input
          className={inputClass}
          placeholder="Separe por virgulas"
          {...register('locaisTrabalho')}
        />
      </label>
      <label className="grid gap-2 font-medium">
        Casos clinicos e necessidades com que possui experiencia
        <input
          className={inputClass}
          placeholder="Separe por virgulas"
          {...register('casosClinicos')}
        />
      </label>
      <label className="grid gap-2 font-medium">
        Cursos realizados
        <input className={inputClass} placeholder="Separe por virgulas" {...register('cursos')} />
      </label>
      {tipo === 'enfermeiro' && (
        <label className="grid gap-2 font-medium">
          Especializacoes
          <input
            className={inputClass}
            placeholder="Separe por virgulas"
            {...register('especializacoes')}
          />
        </label>
      )}
      <ProfessionalReferences register={register} />
    </fieldset>
  );
}

function ProfessionalReferences({ register }: Pick<FieldsProps, 'register'>) {
  return (
    <div className="grid gap-4 border-t border-border pt-5">
      <div>
        <h3 className="font-semibold">Referencias profissionais</h3>
        <p className="mt-1 text-sm text-text-muted">
          Informe ao menos uma pessoa que possa ser contatada.
        </p>
      </div>
      <div className="grid gap-4 rounded-md border border-border p-4 sm:grid-cols-2">
        <label className="grid gap-2 font-medium">
          Nome da referencia
          <input className={inputClass} {...register('referencia1Nome', required)} />
        </label>
        <label className="grid gap-2 font-medium">
          Vinculo profissional
          <input className={inputClass} {...register('referencia1Vinculo', required)} />
        </label>
        <label className="grid gap-2 font-medium">
          Telefone
          <input
            className={inputClass}
            inputMode="tel"
            {...register('referencia1Telefone', required)}
          />
        </label>
        <label className="grid gap-2 font-medium">
          Email <span className="font-normal text-text-muted">(opcional)</span>
          <input className={inputClass} inputMode="email" {...register('referencia1Email')} />
        </label>
      </div>
      <details className="rounded-md border border-border p-4">
        <summary className="cursor-pointer font-medium">Adicionar segunda referencia</summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="grid gap-2 font-medium">
            Nome
            <input className={inputClass} {...register('referencia2Nome')} />
          </label>
          <label className="grid gap-2 font-medium">
            Vinculo profissional
            <input className={inputClass} {...register('referencia2Vinculo')} />
          </label>
          <label className="grid gap-2 font-medium">
            Telefone
            <input className={inputClass} inputMode="tel" {...register('referencia2Telefone')} />
          </label>
          <label className="grid gap-2 font-medium">
            Email
            <input className={inputClass} inputMode="email" {...register('referencia2Email')} />
          </label>
        </div>
      </details>
    </div>
  );
}

const weekdays = [
  ['segunda', 'Segunda'],
  ['terca', 'Terca'],
  ['quarta', 'Quarta'],
  ['quinta', 'Quinta'],
  ['sexta', 'Sexta'],
  ['sabado', 'Sabado'],
  ['domingo', 'Domingo'],
];

function PlantaoAvailability({ register }: Pick<FieldsProps, 'register'>) {
  return (
    <div className="grid gap-5 border-t border-border pt-5">
      <div>
        <h3 className="font-semibold">Disponibilidade para plantoes</h3>
        <p className="mt-1 text-sm text-text-muted">
          Estes dados serao usados nas escalas e na busca por profissionais disponiveis.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="grid gap-2 font-medium">
          Valor por hora
          <input
            className={inputClass}
            min="0"
            step="0.01"
            type="number"
            {...register('valorHora')}
          />
        </label>
        <label className="grid gap-2 font-medium">
          Valor por plantao
          <input
            className={inputClass}
            min="0"
            step="0.01"
            type="number"
            {...register('valorPlantao')}
          />
        </label>
        <label className="grid gap-2 font-medium">
          Raio de atuacao (km)
          <input
            className={inputClass}
            min="1"
            type="number"
            {...register('raioAtuacaoKm', required)}
          />
        </label>
      </div>
      <div className="grid gap-3">
        <span className="font-medium">Dias disponiveis</span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {weekdays.map(([value, label]) => (
            <label className="flex min-h-11 items-center gap-2" key={value}>
              <input
                className="size-4 accent-primary"
                type="checkbox"
                value={value}
                {...register('dias')}
              />
              {label}
            </label>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 font-medium">
          Inicio
          <input className={inputClass} type="time" {...register('inicio', required)} />
        </label>
        <label className="grid gap-2 font-medium">
          Fim
          <input className={inputClass} type="time" {...register('fim', required)} />
        </label>
      </div>
    </div>
  );
}

interface ActivityProps extends FieldsProps {
  tipo: string;
}

export function ProfessionalActivityFields({ errors, register, tipo }: ActivityProps) {
  return (
    <fieldset className="grid gap-5">
      <legend className="sr-only">Perfil e modo de trabalho</legend>
      <div className="grid gap-2 font-medium">
        <label htmlFor="bio-profissional">Descricao do perfil profissional</label>
        <textarea
          aria-describedby="bio-profissional-ajuda"
          className={`${inputClass} min-h-32 py-3`}
          id="bio-profissional"
          {...register('bio', required)}
        />
        <span className="text-sm text-text-muted" id="bio-profissional-ajuda">
          Entre 100 e 1000 caracteres.
        </span>
        <ErrorText message={errors.bio?.message} />
      </div>
      <div className="grid gap-2 font-medium">
        <label htmlFor="modo-trabalho">Como voce trabalha</label>
        <textarea
          aria-describedby="modo-trabalho-ajuda"
          className={`${inputClass} min-h-28 py-3`}
          id="modo-trabalho"
          {...register('modoTrabalho', required)}
        />
        <span className="text-sm text-text-muted" id="modo-trabalho-ajuda">
          Explique sua comunicacao, rotina, limites e forma de organizar o cuidado ou atendimento.
        </span>
        <ErrorText message={errors.modoTrabalho?.message} />
      </div>
      {tipo === 'assistente' ? (
        <div className="rounded-md border border-primary/30 bg-primary-50 p-4">
          <h3 className="font-semibold">Atuacao assistencial</h3>
          <p className="mt-1 text-sm text-text-muted">
            Este perfil acompanha o cliente assistido e pode contribuir com orientacoes. Ele nao
            recebe convites nem configura disponibilidade para plantoes regulares.
          </p>
        </div>
      ) : (
        <PlantaoAvailability register={register} />
      )}
    </fieldset>
  );
}
