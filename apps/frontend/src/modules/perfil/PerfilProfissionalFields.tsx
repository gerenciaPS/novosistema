import type { FieldErrors, UseFormRegister } from 'react-hook-form';

export interface ProfissionalFormValues {
  nomeCompleto: string;
  cpf: string;
  rg: string;
  dataNascimento: string;
  telefone: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  profissaoAssistente: string;
  outraProfissao: string;
  registroProfissional: string;
  conselho: string;
  ufConselho: string;
  categoriaRegistro: string;
  situacaoRegistro: string;
  validadeRegistro: string;
  especialidade: string;
  especializacoes: string;
  formacao: string;
  experienciaAnos: string;
  experienciaProfissional: string;
  locaisTrabalho: string;
  casosClinicos: string;
  cursos: string;
  referencia1Nome: string;
  referencia1Vinculo: string;
  referencia1Telefone: string;
  referencia1Email: string;
  referencia2Nome: string;
  referencia2Vinculo: string;
  referencia2Telefone: string;
  referencia2Email: string;
  bio: string;
  modoTrabalho: string;
  valorHora: string;
  valorPlantao: string;
  raioAtuacaoKm: string;
  dias: string[];
  inicio: string;
  fim: string;
}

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

interface PersonalProps extends FieldsProps {
  email: string;
}

export function ProfessionalPersonalFields({ email, errors, register }: PersonalProps) {
  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="sr-only">Dados pessoais</legend>
      <label className="grid gap-2 font-medium sm:col-span-2">
        Nome completo
        <input className={inputClass} {...register('nomeCompleto', required)} />
        <ErrorText message={errors.nomeCompleto?.message} />
      </label>
      <label className="grid gap-2 font-medium sm:col-span-2">
        Email da conta
        <input className={`${inputClass} bg-bg-elevated`} readOnly value={email} />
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
        Telefone
        <input className={inputClass} inputMode="tel" {...register('telefone', required)} />
        <ErrorText message={errors.telefone?.message} />
      </label>
    </fieldset>
  );
}

interface AddressProps extends FieldsProps {
  cepFeedback?: string;
  cepLoading: boolean;
}

export function ProfessionalAddressFields(props: AddressProps) {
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
    </fieldset>
  );
}
