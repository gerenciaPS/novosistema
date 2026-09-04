import type { SalvarPerfilProfissionalBody } from '@quero-cuidar/shared';

function nullablePrice(value: number | undefined) {
  return value === undefined ? null : value;
}

function registrationPayload(input: SalvarPerfilProfissionalBody) {
  if (input.tipo === 'cuidador') {
    return {
      p_registro_profissional: '',
      p_conselho: 'SEM_CONSELHO',
      p_uf_conselho: null,
      p_categoria_registro: '',
      p_situacao_registro: '',
      p_validade_registro: null,
      p_especialidade: '',
      p_especializacoes: [],
    };
  }
  if (input.tipo === 'assistente') {
    return {
      p_registro_profissional: input.registroProfissional,
      p_conselho: input.conselho,
      p_uf_conselho: input.ufConselho || null,
      p_categoria_registro: input.categoriaRegistro,
      p_situacao_registro: input.situacaoRegistro,
      p_validade_registro: input.validadeRegistro || null,
      p_especialidade: input.especialidade,
      p_especializacoes: [],
    };
  }
  return {
    p_registro_profissional: input.registroProfissional,
    p_conselho: input.conselho,
    p_uf_conselho: input.ufConselho,
    p_categoria_registro: input.categoriaRegistro,
    p_situacao_registro: input.situacaoRegistro,
    p_validade_registro: input.validadeRegistro || null,
    p_especialidade: '',
    p_especializacoes: input.tipo === 'enfermeiro' ? input.especializacoes : [],
  };
}

function activityPayload(input: SalvarPerfilProfissionalBody) {
  if (input.tipo === 'assistente') {
    return {
      p_valor_hora: null,
      p_valor_plantao: null,
      p_raio_atuacao_km: null,
      p_disponibilidade: [],
    };
  }
  return {
    p_valor_hora: nullablePrice(input.valorHora),
    p_valor_plantao: nullablePrice(input.valorPlantao),
    p_raio_atuacao_km: input.raioAtuacaoKm,
    p_disponibilidade: input.disponibilidade,
  };
}

function professionalIdentity(input: SalvarPerfilProfissionalBody) {
  if (input.tipo === 'assistente') {
    return {
      p_profissao: input.profissaoAssistente,
      p_outra_profissao: input.outraProfissao,
    };
  }
  return { p_profissao: input.profissao, p_outra_profissao: '' };
}

export function buildProfessionalRpcPayload(input: SalvarPerfilProfissionalBody) {
  return {
    p_tipo: input.tipo,
    p_categoria_atuacao: input.categoriaAtuacao,
    ...professionalIdentity(input),
    p_cpf: input.cpf,
    p_nome_completo: input.nomeCompleto,
    p_rg: input.rg,
    p_data_nascimento: input.dataNascimento,
    p_telefone: input.telefone,
    p_cep: input.cep,
    p_logradouro: input.logradouro,
    p_numero: input.numero,
    p_complemento: input.complemento,
    p_bairro: input.bairro,
    p_cidade: input.cidade,
    p_uf: input.uf,
    ...registrationPayload(input),
    p_formacao: input.formacao,
    p_experiencia_anos: input.experienciaAnos,
    p_experiencia_profissional: input.experienciaProfissional,
    p_locais_trabalho: input.locaisTrabalho,
    p_casos_clinicos: input.casosClinicos,
    p_cursos: input.cursos,
    p_referencias_profissionais: input.referenciasProfissionais,
    p_bio: input.bio,
    p_modo_trabalho: input.modoTrabalho,
    ...activityPayload(input),
  };
}
