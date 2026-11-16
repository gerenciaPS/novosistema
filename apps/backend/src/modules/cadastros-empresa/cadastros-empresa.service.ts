import {
  ClienteAssistidoEmpresaSchema,
  ERROR_CODES,
  FamiliaEmpresaSchema,
  type ClienteAssistidoEmpresaInput,
  type FamiliaEmpresaInput,
  type ListarCadastrosEmpresaQuery,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import type { CadastrosEmpresaServiceContract } from './cadastros-empresa.types';

interface FamiliaRow {
  id: string;
  usuario_id: string | null;
  nome_responsavel: string;
  cpf: string | null;
  telefone: string;
  email: string | null;
  parentesco: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  observacoes: string;
  ativo: boolean;
  criado_em: string;
  atualizado_em: string;
}

interface ClienteRow {
  id: string;
  familia_empresa_id: string;
  paciente_id: string | null;
  nome_completo: string;
  cpf: string | null;
  data_nascimento: string | null;
  sexo: ClienteAssistidoEmpresaInput['sexo'];
  telefone: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  necessidades_cuidado: string;
  observacoes: string;
  ativo: boolean;
  criado_em: string;
  atualizado_em: string;
  familias_empresa: { nome_responsavel: string } | null;
}

function optional(value: string) {
  return value || null;
}

function text(value: string | null) {
  return value || '';
}

function cadastroError(error?: { code?: string; message?: string }) {
  if (error?.code === '23505') {
    return new AppError(ERROR_CODES.CPF_JA_CADASTRADO, 'Este CPF ja esta cadastrado.', 409);
  }
  if (error?.code === '42501') {
    return new AppError(ERROR_CODES.ACESSO_NEGADO, 'Acesso empresarial nao autorizado.', 403);
  }
  if (error?.code === 'PGRST116') {
    return new AppError(ERROR_CODES.NAO_ENCONTRADO, 'Cadastro nao encontrado.', 404);
  }
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel salvar o cadastro empresarial.',
    503,
  );
}

function mapFamilia(row: FamiliaRow) {
  return FamiliaEmpresaSchema.parse({
    id: row.id,
    usuarioId: row.usuario_id,
    nomeResponsavel: row.nome_responsavel,
    cpf: text(row.cpf),
    telefone: row.telefone,
    email: text(row.email),
    parentesco: text(row.parentesco),
    cep: text(row.cep),
    logradouro: text(row.logradouro),
    numero: text(row.numero),
    complemento: text(row.complemento),
    bairro: text(row.bairro),
    cidade: text(row.cidade),
    uf: text(row.uf),
    observacoes: row.observacoes,
    ativo: row.ativo,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
  });
}

function mapCliente(row: ClienteRow) {
  return ClienteAssistidoEmpresaSchema.parse({
    id: row.id,
    pacienteId: row.paciente_id,
    familiaEmpresaId: row.familia_empresa_id,
    familiaNome: row.familias_empresa?.nome_responsavel || 'Responsavel nao informado',
    nomeCompleto: row.nome_completo,
    cpf: text(row.cpf),
    dataNascimento: text(row.data_nascimento),
    sexo: row.sexo,
    telefone: text(row.telefone),
    cep: text(row.cep),
    logradouro: text(row.logradouro),
    numero: text(row.numero),
    complemento: text(row.complemento),
    bairro: text(row.bairro),
    cidade: text(row.cidade),
    uf: text(row.uf),
    necessidadesCuidado: row.necessidades_cuidado,
    observacoes: row.observacoes,
    ativo: row.ativo,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
  });
}

export class CadastrosEmpresaService implements CadastrosEmpresaServiceContract {
  private async requireAccess(usuario: Usuario, accessToken: string) {
    if (!['admin', 'gestor_escala'].includes(usuario.tipo)) throw cadastroError({ code: '42501' });
    const { data, error } = await supabaseAuth(accessToken).rpc('usuario_pode_gerir_admissoes');
    if (error || data !== true) throw cadastroError(error ?? { code: '42501' });
  }

  async listarFamilias(usuario: Usuario, accessToken: string, query: ListarCadastrosEmpresaQuery) {
    await this.requireAccess(usuario, accessToken);
    let request = supabaseAuth(accessToken)
      .from('familias_empresa')
      .select('*')
      .order('nome_responsavel');
    if (query.busca) request = request.ilike('nome_responsavel', `%${query.busca}%`);
    if (query.ativo !== undefined) request = request.eq('ativo', query.ativo);
    const { data, error } = await request;
    if (error) throw cadastroError(error);
    return ((data ?? []) as FamiliaRow[]).map(mapFamilia);
  }

  async salvarFamilia(
    usuario: Usuario,
    accessToken: string,
    id: string | null,
    input: FamiliaEmpresaInput,
  ) {
    await this.requireAccess(usuario, accessToken);
    const payload = {
      nome_responsavel: input.nomeResponsavel,
      cpf: optional(input.cpf),
      telefone: input.telefone,
      email: optional(input.email),
      parentesco: optional(input.parentesco),
      cep: optional(input.cep),
      logradouro: optional(input.logradouro),
      numero: optional(input.numero),
      complemento: optional(input.complemento),
      bairro: optional(input.bairro),
      cidade: optional(input.cidade),
      uf: optional(input.uf),
      observacoes: input.observacoes,
      ativo: input.ativo,
      atualizado_por: usuario.id,
      ...(id ? {} : { criado_por: usuario.id }),
    };
    const request = id
      ? supabaseAuth(accessToken).from('familias_empresa').update(payload).eq('id', id)
      : supabaseAuth(accessToken).from('familias_empresa').insert(payload);
    const { data, error } = await request.select('*').single();
    if (error) throw cadastroError(error);
    return mapFamilia(data as FamiliaRow);
  }

  async listarClientes(usuario: Usuario, accessToken: string, query: ListarCadastrosEmpresaQuery) {
    await this.requireAccess(usuario, accessToken);
    let request = supabaseAuth(accessToken)
      .from('clientes_assistidos_empresa')
      .select('*, familias_empresa(nome_responsavel)')
      .order('nome_completo');
    if (query.busca) request = request.ilike('nome_completo', `%${query.busca}%`);
    if (query.ativo !== undefined) request = request.eq('ativo', query.ativo);
    if (query.familiaEmpresaId) {
      request = request.eq('familia_empresa_id', query.familiaEmpresaId);
    }
    const { data, error } = await request;
    if (error) throw cadastroError(error);
    return ((data ?? []) as unknown as ClienteRow[]).map(mapCliente);
  }

  async salvarCliente(
    usuario: Usuario,
    accessToken: string,
    id: string | null,
    input: ClienteAssistidoEmpresaInput,
  ) {
    await this.requireAccess(usuario, accessToken);
    const payload = {
      familia_empresa_id: input.familiaEmpresaId,
      nome_completo: input.nomeCompleto,
      cpf: optional(input.cpf),
      data_nascimento: optional(input.dataNascimento),
      sexo: input.sexo,
      telefone: optional(input.telefone),
      cep: optional(input.cep),
      logradouro: optional(input.logradouro),
      numero: optional(input.numero),
      complemento: optional(input.complemento),
      bairro: optional(input.bairro),
      cidade: optional(input.cidade),
      uf: optional(input.uf),
      necessidades_cuidado: input.necessidadesCuidado,
      observacoes: input.observacoes,
      ativo: input.ativo,
      atualizado_por: usuario.id,
      ...(id ? {} : { criado_por: usuario.id }),
    };
    const request = id
      ? supabaseAuth(accessToken).from('clientes_assistidos_empresa').update(payload).eq('id', id)
      : supabaseAuth(accessToken).from('clientes_assistidos_empresa').insert(payload);
    const { data, error } = await request.select('*, familias_empresa(nome_responsavel)').single();
    if (error) throw cadastroError(error);
    return mapCliente(data as unknown as ClienteRow);
  }
}
