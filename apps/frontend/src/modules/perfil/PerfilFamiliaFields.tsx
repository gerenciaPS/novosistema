import type { SalvarPerfilFamiliaInput } from '@quero-cuidar/shared';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';

interface StepProps {
  errors: FieldErrors<SalvarPerfilFamiliaInput>;
  register: UseFormRegister<SalvarPerfilFamiliaInput>;
}

interface AddressFieldsProps extends StepProps {
  cepFeedback?: string;
  cepLoading: boolean;
}

const inputClass =
  'min-h-11 w-full rounded-md border border-border bg-bg px-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-100';

function ErrorText({ message }: { message?: string }) {
  if (!message) return null;
  return <span className="text-sm text-danger">{message}</span>;
}

export function PersonalFields({ errors, register }: StepProps) {
  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="sr-only">Dados pessoais</legend>
      <label className="grid gap-2 font-medium sm:col-span-2" htmlFor="nomeCompleto">
        Nome completo
        <input
          autoComplete="name"
          className={inputClass}
          id="nomeCompleto"
          {...register('nomeCompleto')}
        />
        <ErrorText message={errors.nomeCompleto?.message} />
      </label>
      <label className="grid gap-2 font-medium" htmlFor="cpf">
        CPF
        <input
          className={inputClass}
          id="cpf"
          inputMode="numeric"
          placeholder="000.000.000-00"
          {...register('cpf')}
        />
        <ErrorText message={errors.cpf?.message} />
      </label>
      <label className="grid gap-2 font-medium" htmlFor="rg">
        RG
        <input className={inputClass} id="rg" {...register('rg')} />
        <ErrorText message={errors.rg?.message} />
      </label>
      <label className="grid gap-2 font-medium" htmlFor="dataNascimento">
        Data de nascimento
        <input
          className={inputClass}
          id="dataNascimento"
          type="date"
          {...register('dataNascimento')}
        />
        <ErrorText message={errors.dataNascimento?.message} />
      </label>
      <label className="grid gap-2 font-medium" htmlFor="telefone">
        Telefone
        <input
          autoComplete="tel"
          className={inputClass}
          id="telefone"
          inputMode="tel"
          placeholder="(00) 00000-0000"
          {...register('telefone')}
        />
        <ErrorText message={errors.telefone?.message} />
      </label>
    </fieldset>
  );
}

export function AddressFields({ errors, register, cepFeedback, cepLoading }: AddressFieldsProps) {
  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="sr-only">Endereco</legend>
      <label className="grid gap-2 font-medium" htmlFor="cep">
        CEP
        <input
          autoComplete="postal-code"
          className={inputClass}
          id="cep"
          inputMode="numeric"
          {...register('cep')}
        />
        <ErrorText message={errors.cep?.message} />
        {cepLoading && <span className="text-sm text-text-muted">Buscando endereco...</span>}
        {cepFeedback && <span className="text-sm text-danger">{cepFeedback}</span>}
      </label>
      <label className="grid gap-2 font-medium" htmlFor="uf">
        UF
        <input
          autoComplete="address-level1"
          className={inputClass}
          id="uf"
          maxLength={2}
          {...register('uf')}
        />
        <ErrorText message={errors.uf?.message} />
      </label>
      <label className="grid gap-2 font-medium sm:col-span-2" htmlFor="logradouro">
        Logradouro
        <input
          autoComplete="street-address"
          className={inputClass}
          id="logradouro"
          {...register('logradouro')}
        />
        <ErrorText message={errors.logradouro?.message} />
      </label>
      <label className="grid gap-2 font-medium" htmlFor="numero">
        Numero
        <input className={inputClass} id="numero" {...register('numero')} />
        <ErrorText message={errors.numero?.message} />
      </label>
      <label className="grid gap-2 font-medium" htmlFor="complemento">
        Complemento <span className="font-normal text-text-muted">(opcional)</span>
        <input className={inputClass} id="complemento" {...register('complemento')} />
        <ErrorText message={errors.complemento?.message} />
      </label>
      <label className="grid gap-2 font-medium" htmlFor="bairro">
        Bairro
        <input
          autoComplete="address-level3"
          className={inputClass}
          id="bairro"
          {...register('bairro')}
        />
        <ErrorText message={errors.bairro?.message} />
      </label>
      <label className="grid gap-2 font-medium" htmlFor="cidade">
        Cidade
        <input
          autoComplete="address-level2"
          className={inputClass}
          id="cidade"
          {...register('cidade')}
        />
        <ErrorText message={errors.cidade?.message} />
      </label>
    </fieldset>
  );
}

export function ContactFields({ errors, register }: StepProps) {
  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="sr-only">Familia e contatos</legend>
      <label className="grid gap-2 font-medium" htmlFor="nomePai">
        Nome do pai
        <input className={inputClass} id="nomePai" {...register('nomePai')} />
        <ErrorText message={errors.nomePai?.message} />
      </label>
      <label className="grid gap-2 font-medium" htmlFor="nomeMae">
        Nome da mae
        <input className={inputClass} id="nomeMae" {...register('nomeMae')} />
        <ErrorText message={errors.nomeMae?.message} />
      </label>
      <label className="grid gap-2 font-medium" htmlFor="contatoEmergencia1Nome">
        Primeiro contato de emergencia
        <input
          className={inputClass}
          id="contatoEmergencia1Nome"
          {...register('contatoEmergencia1Nome')}
        />
        <ErrorText message={errors.contatoEmergencia1Nome?.message} />
      </label>
      <label className="grid gap-2 font-medium" htmlFor="contatoEmergencia1Telefone">
        Telefone do primeiro contato
        <input
          className={inputClass}
          id="contatoEmergencia1Telefone"
          inputMode="tel"
          {...register('contatoEmergencia1Telefone')}
        />
        <ErrorText message={errors.contatoEmergencia1Telefone?.message} />
      </label>
      <label className="grid gap-2 font-medium" htmlFor="contatoEmergencia2Nome">
        Segundo contato de emergencia
        <input
          className={inputClass}
          id="contatoEmergencia2Nome"
          {...register('contatoEmergencia2Nome')}
        />
        <ErrorText message={errors.contatoEmergencia2Nome?.message} />
      </label>
      <label className="grid gap-2 font-medium" htmlFor="contatoEmergencia2Telefone">
        Telefone do segundo contato
        <input
          className={inputClass}
          id="contatoEmergencia2Telefone"
          inputMode="tel"
          {...register('contatoEmergencia2Telefone')}
        />
        <ErrorText message={errors.contatoEmergencia2Telefone?.message} />
      </label>
      <label className="grid gap-2 font-medium sm:col-span-2" htmlFor="comoFicouSabendo">
        Como conheceu a Quero Cuidar?
        <select className={inputClass} id="comoFicouSabendo" {...register('comoFicouSabendo')}>
          <option value="">Selecione</option>
          <option value="indicacao">Indicacao</option>
          <option value="redes_sociais">Redes sociais</option>
          <option value="busca_internet">Busca na internet</option>
          <option value="profissional_saude">Profissional de saude</option>
          <option value="outro">Outro</option>
        </select>
        <ErrorText message={errors.comoFicouSabendo?.message} />
      </label>
    </fieldset>
  );
}
