import {
  SalvarPerfilProfissionalBodySchema,
  type PerfilProfissional,
  type SalvarPerfilProfissionalBody,
  type TipoUsuario,
} from '@quero-cuidar/shared';

import type { ProfissionalFormValues } from './PerfilProfissionalFields';

export const profissionalDefaults: ProfissionalFormValues = {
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
  profissaoAssistente: '',
  outraProfissao: '',
  registroProfissional: '',
  conselho: 'SEM_CONSELHO',
  ufConselho: '',
  categoriaRegistro: '',
  situacaoRegistro: 'ativo',
  validadeRegistro: '',
  especialidade: '',
  especializacoes: '',
  formacao: '',
  experienciaAnos: '',
  experienciaProfissional: '',
  locaisTrabalho: '',
  casosClinicos: '',
  cursos: '',
  referencia1Nome: '',
  referencia1Vinculo: '',
  referencia1Telefone: '',
  referencia1Email: '',
  referencia2Nome: '',
  referencia2Vinculo: '',
  referencia2Telefone: '',
  referencia2Email: '',
  bio: '',
  modoTrabalho: '',
  valorHora: '',
  valorPlantao: '',
  raioAtuacaoKm: '20',
  dias: [],
  inicio: '08:00',
  fim: '18:00',
};

const textList = (value: string[] | undefined) => (value ?? []).join(', ');
const moneyValue = (value: number | undefined) => (value === undefined ? '' : String(value));

function professionalRegistrationFields(profile: PerfilProfissional) {
  return {
    profissaoAssistente: 'profissaoAssistente' in profile ? profile.profissaoAssistente : '',
    outraProfissao: 'outraProfissao' in profile ? profile.outraProfissao : '',
    registroProfissional:
      'registroProfissional' in profile ? (profile.registroProfissional ?? '') : '',
    conselho: 'conselho' in profile ? (profile.conselho ?? 'SEM_CONSELHO') : 'SEM_CONSELHO',
    ufConselho: 'ufConselho' in profile ? (profile.ufConselho ?? '') : '',
    categoriaRegistro: 'categoriaRegistro' in profile ? (profile.categoriaRegistro ?? '') : '',
  };
}

function professionalSpecialtyFields(profile: PerfilProfissional) {
  return {
    situacaoRegistro: 'situacaoRegistro' in profile ? (profile.situacaoRegistro ?? '') : '',
    validadeRegistro: 'validadeRegistro' in profile ? profile.validadeRegistro : '',
    especialidade: 'especialidade' in profile ? (profile.especialidade ?? '') : '',
    especializacoes: 'especializacoes' in profile ? textList(profile.especializacoes) : '',
  };
}

function professionalReferenceFields(profile: PerfilProfissional) {
  const empty = { nome: '', vinculo: '', telefone: '', email: '' };
  const firstReference = profile.referenciasProfissionais[0] ?? empty;
  const secondReference = profile.referenciasProfissionais[1] ?? empty;
  return {
    referencia1Nome: firstReference.nome,
    referencia1Vinculo: firstReference.vinculo,
    referencia1Telefone: firstReference.telefone,
    referencia1Email: firstReference.email,
    referencia2Nome: secondReference.nome,
    referencia2Vinculo: secondReference.vinculo,
    referencia2Telefone: secondReference.telefone,
    referencia2Email: secondReference.email,
  };
}

function professionalAvailabilityFields(profile: PerfilProfissional) {
  const availability = 'disponibilidade' in profile ? profile.disponibilidade : [];
  const firstAvailability = availability[0] ?? profissionalDefaults;
  return {
    valorHora: 'valorHora' in profile ? moneyValue(profile.valorHora) : '',
    valorPlantao: 'valorPlantao' in profile ? moneyValue(profile.valorPlantao) : '',
    raioAtuacaoKm:
      'raioAtuacaoKm' in profile
        ? String(profile.raioAtuacaoKm)
        : profissionalDefaults.raioAtuacaoKm,
    dias: availability.map((item) => item.dia),
    inicio: firstAvailability.inicio,
    fim: firstAvailability.fim,
  };
}

export function professionalProfileToFormValues(
  profile: PerfilProfissional,
): ProfissionalFormValues {
  return {
    ...profissionalDefaults,
    nomeCompleto: profile.nomeCompleto,
    cpf: profile.cpf,
    rg: profile.rg,
    dataNascimento: profile.dataNascimento,
    telefone: profile.telefone,
    cep: profile.cep,
    logradouro: profile.logradouro,
    numero: profile.numero,
    complemento: profile.complemento,
    bairro: profile.bairro,
    cidade: profile.cidade,
    uf: profile.uf,
    ...professionalRegistrationFields(profile),
    ...professionalSpecialtyFields(profile),
    formacao: profile.formacao,
    experienciaAnos: String(profile.experienciaAnos),
    experienciaProfissional: profile.experienciaProfissional,
    locaisTrabalho: textList(profile.locaisTrabalho),
    casosClinicos: textList(profile.casosClinicos),
    cursos: textList(profile.cursos),
    ...professionalReferenceFields(profile),
    bio: profile.bio,
    modoTrabalho: profile.modoTrabalho,
    ...professionalAvailabilityFields(profile),
  };
}

const listFrom = (value: string) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

function referencesFrom(values: ProfissionalFormValues) {
  const referencias = [
    {
      nome: values.referencia1Nome,
      vinculo: values.referencia1Vinculo,
      telefone: values.referencia1Telefone,
      email: values.referencia1Email,
    },
  ];
  if (
    values.referencia2Nome ||
    values.referencia2Vinculo ||
    values.referencia2Telefone ||
    values.referencia2Email
  ) {
    referencias.push({
      nome: values.referencia2Nome,
      vinculo: values.referencia2Vinculo,
      telefone: values.referencia2Telefone,
      email: values.referencia2Email,
    });
  }
  return referencias;
}

export function buildProfessionalInput(tipo: TipoUsuario, values: ProfissionalFormValues) {
  const base = {
    tipo,
    nomeCompleto: values.nomeCompleto,
    cpf: values.cpf,
    rg: values.rg,
    dataNascimento: values.dataNascimento,
    telefone: values.telefone,
    cep: values.cep,
    logradouro: values.logradouro,
    numero: values.numero,
    complemento: values.complemento,
    bairro: values.bairro,
    cidade: values.cidade,
    uf: values.uf,
    formacao: values.formacao,
    experienciaAnos: values.experienciaAnos,
    experienciaProfissional: values.experienciaProfissional,
    locaisTrabalho: listFrom(values.locaisTrabalho),
    casosClinicos: listFrom(values.casosClinicos),
    cursos: listFrom(values.cursos),
    referenciasProfissionais: referencesFrom(values),
    bio: values.bio,
    modoTrabalho: values.modoTrabalho,
  };

  if (tipo === 'assistente') {
    return SalvarPerfilProfissionalBodySchema.safeParse({
      ...base,
      categoriaAtuacao: 'assistente',
      profissaoAssistente: values.profissaoAssistente,
      outraProfissao: values.outraProfissao,
      especialidade: values.especialidade,
      conselho: values.conselho,
      registroProfissional: values.registroProfissional,
      ufConselho: values.ufConselho,
      categoriaRegistro: values.categoriaRegistro,
      situacaoRegistro: values.situacaoRegistro,
      validadeRegistro: values.validadeRegistro,
    });
  }

  const plantao = {
    ...base,
    categoriaAtuacao: 'plantao',
    valorHora: values.valorHora,
    valorPlantao: values.valorPlantao,
    raioAtuacaoKm: values.raioAtuacaoKm,
    disponibilidade: values.dias.map((dia) => ({
      dia,
      inicio: values.inicio,
      fim: values.fim,
    })),
  };

  if (tipo === 'cuidador') {
    return SalvarPerfilProfissionalBodySchema.safeParse({
      ...plantao,
      profissao: 'cuidador',
    });
  }
  if (tipo === 'tecnico') {
    return SalvarPerfilProfissionalBodySchema.safeParse({
      ...plantao,
      profissao: 'tecnico_enfermagem',
      registroProfissional: values.registroProfissional,
      conselho: 'COREN',
      ufConselho: values.ufConselho,
      categoriaRegistro: values.categoriaRegistro,
      situacaoRegistro: values.situacaoRegistro,
      validadeRegistro: values.validadeRegistro,
    });
  }
  if (tipo === 'enfermeiro') {
    return SalvarPerfilProfissionalBodySchema.safeParse({
      ...plantao,
      profissao: 'enfermeiro',
      registroProfissional: values.registroProfissional,
      conselho: 'COREN',
      ufConselho: values.ufConselho,
      categoriaRegistro: values.categoriaRegistro,
      situacaoRegistro: values.situacaoRegistro,
      validadeRegistro: values.validadeRegistro,
      especializacoes: listFrom(values.especializacoes),
    });
  }

  return SalvarPerfilProfissionalBodySchema.safeParse({ ...base, tipo });
}

export function professionalError(result: ReturnType<typeof buildProfessionalInput>) {
  if (result.success) return undefined;
  return result.error.issues[0]?.message ?? 'Revise os dados profissionais.';
}

export type ProfessionalInput = SalvarPerfilProfissionalBody;
