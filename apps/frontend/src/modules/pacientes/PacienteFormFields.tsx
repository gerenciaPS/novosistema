import type { CriarPacienteInput } from '@quero-cuidar/shared';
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

export function PatientIdentificationFields({ errors, register }: FieldsProps) {
  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="sr-only">Identificacao</legend>
      <label className="grid gap-2 font-medium sm:col-span-2">
        Nome completo
        <input className={inputClass} {...register('nomeCompleto', required)} />
        <ErrorText message={errors.nomeCompleto?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        CPF
        <input className={inputClass} inputMode="numeric" {...register('cpf', required)} />
        <ErrorText message={errors.cpf?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        RG
        <input className={inputClass} {...register('rg', required)} />
        <ErrorText message={errors.rg?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        Data de nascimento
        <input className={inputClass} type="date" {...register('dataNascimento', required)} />
        <ErrorText message={errors.dataNascimento?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        Sexo
        <select className={inputClass} {...register('sexo', required)}>
          <option value="">Selecione</option>
          <option value="feminino">Feminino</option>
          <option value="masculino">Masculino</option>
          <option value="nao_informado">Prefiro nao informar</option>
        </select>
        <ErrorText message={errors.sexo?.message} />
      </label>
    </fieldset>
  );
}

interface AddressProps extends FieldsProps {
  cepFeedback?: string;
  cepLoading: boolean;
}

export function PatientAddressFields(props: AddressProps) {
  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="sr-only">Endereco</legend>
      <label className="grid gap-2 font-medium">
        CEP
        <input className={inputClass} inputMode="numeric" {...props.register('cep', required)} />
        <ErrorText message={props.errors.cep?.message} />
        {props.cepLoading && <span className="text-sm text-text-muted">Buscando endereco...</span>}
        {props.cepFeedback && <span className="text-sm text-danger">{props.cepFeedback}</span>}
      </label>
      <label className="grid gap-2 font-medium">
        UF
        <input className={inputClass} maxLength={2} {...props.register('uf', required)} />
        <ErrorText message={props.errors.uf?.message} />
      </label>
      <label className="grid gap-2 font-medium sm:col-span-2">
        Logradouro
        <input className={inputClass} {...props.register('logradouro', required)} />
        <ErrorText message={props.errors.logradouro?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        Numero
        <input className={inputClass} {...props.register('numero', required)} />
        <ErrorText message={props.errors.numero?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        Complemento <span className="font-normal text-text-muted">(opcional)</span>
        <input className={inputClass} {...props.register('complemento')} />
      </label>
      <label className="grid gap-2 font-medium">
        Bairro
        <input className={inputClass} {...props.register('bairro', required)} />
        <ErrorText message={props.errors.bairro?.message} />
      </label>
      <label className="grid gap-2 font-medium">
        Cidade
        <input className={inputClass} {...props.register('cidade', required)} />
        <ErrorText message={props.errors.cidade?.message} />
      </label>
      <p className="text-sm text-text-muted sm:col-span-2">
        As coordenadas sao calculadas ao salvar e usadas futuramente na busca e no check-in.
      </p>
    </fieldset>
  );
}
