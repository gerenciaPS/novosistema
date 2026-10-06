import {
  ERROR_CODES,
  type PerfilFamilia,
  type PerfilProfissional,
  type PerfilStatus,
  type SalvarPerfilFamiliaBody,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import type { PerfilServiceContract } from './perfil.types';
import { ViaCepProvider, type CepProvider } from './cep-provider';
import { getPerfilProfissional, salvarPerfilProfissional } from './perfil-profissional.service';
import { confirmarUploadPerfil, solicitarUploadPerfil } from './perfil-midias.service';
import {
  listarVerificacoesProfissionais,
  revisarDocumentoProfissional,
} from './perfil-verificacao.service';

interface PerfilFamiliaRow {
  id: string;
  usuario_id: string;
  cpf: string;
  nome_completo: string;
  rg: string;
  data_nascimento: string;
  telefone: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  cidade: string;
  uf: string;
  nome_pai: string;
  nome_mae: string;
  contato_emergencia_1_nome: string;
  contato_emergencia_1_telefone: string;
  contato_emergencia_2_nome: string;
  contato_emergencia_2_telefone: string;
  como_ficou_sabendo: PerfilFamilia['comoFicouSabendo'];
}

const PERFIL_FAMILIA_SELECT = [
  'id',
  'usuario_id',
  'cpf',
  'nome_completo',
  'rg',
  'data_nascimento',
  'telefone',
  'cep',
  'logradouro',
  'numero',
  'complemento',
  'bairro',
  'cidade',
  'uf',
  'nome_pai',
  'nome_mae',
  'contato_emergencia_1_nome',
  'contato_emergencia_1_telefone',
  'contato_emergencia_2_nome',
  'contato_emergencia_2_telefone',
  'como_ficou_sabendo',
].join(',');

function mapPerfilFamilia(row: PerfilFamiliaRow): PerfilFamilia {
  return {
    id: row.id,
    usuarioId: row.usuario_id,
    cpf: row.cpf.trim(),
    nomeCompleto: row.nome_completo,
    rg: row.rg,
    dataNascimento: row.data_nascimento,
    telefone: row.telefone,
    cep: row.cep.trim(),
    logradouro: row.logradouro,
    numero: row.numero,
    complemento: row.complemento ?? '',
    bairro: row.bairro,
    cidade: row.cidade,
    uf: row.uf.trim(),
    nomePai: row.nome_pai,
    nomeMae: row.nome_mae,
    contatoEmergencia1Nome: row.contato_emergencia_1_nome,
    contatoEmergencia1Telefone: row.contato_emergencia_1_telefone,
    contatoEmergencia2Nome: row.contato_emergencia_2_nome,
    contatoEmergencia2Telefone: row.contato_emergencia_2_telefone,
    comoFicouSabendo: row.como_ficou_sabendo,
  };
}

function mapDatabaseError(error: { code?: string }) {
  if (error.code === '23505') {
    return new AppError(
      ERROR_CODES.CPF_JA_CADASTRADO,
      'Este CPF ja esta vinculado a outra conta.',
      409,
    );
  }
  if (error.code === '42501') {
    return new AppError(ERROR_CODES.ACESSO_NEGADO, 'Este perfil nao pertence a sua conta.', 403);
  }
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel salvar o perfil neste momento.',
    503,
  );
}

export class PerfilService implements PerfilServiceContract {
  constructor(private readonly cepProvider: CepProvider = new ViaCepProvider()) {}

  buscarCep(cep: string) {
    return this.cepProvider.buscar(cep);
  }

  async getPerfil(
    usuario: Usuario,
    accessToken: string,
  ): Promise<PerfilFamilia | PerfilProfissional | null> {
    if (usuario.tipo !== 'familia') return getPerfilProfissional(usuario, accessToken);
    const { data, error } = await supabaseAuth(accessToken)
      .from('perfis_familia')
      .select(PERFIL_FAMILIA_SELECT)
      .eq('usuario_id', usuario.id)
      .maybeSingle<PerfilFamiliaRow>();

    if (error) throw mapDatabaseError(error);
    return data ? mapPerfilFamilia(data) : null;
  }

  salvarProfissional = salvarPerfilProfissional;

  solicitarUpload = solicitarUploadPerfil;

  confirmarUpload = confirmarUploadPerfil;

  listarVerificacoes = listarVerificacoesProfissionais;

  revisarDocumento = revisarDocumentoProfissional;

  getStatus(usuario: Usuario): PerfilStatus {
    if (!usuario.perfilCompleto) {
      return {
        tipo: usuario.tipo,
        perfilCompleto: false,
        proximaEtapa: usuario.tipo === 'familia' ? 'perfil_familia' : 'perfil_profissional',
      };
    }
    return {
      tipo: usuario.tipo,
      perfilCompleto: true,
      proximaEtapa: usuario.tipo === 'familia' ? 'paciente' : 'painel',
    };
  }

  async salvarFamilia(usuario: Usuario, accessToken: string, input: SalvarPerfilFamiliaBody) {
    if (usuario.tipo !== 'familia') {
      throw new AppError(
        ERROR_CODES.ACESSO_NEGADO,
        'Somente uma conta de familia pode salvar este perfil.',
        403,
      );
    }

    const { error } = await supabaseAuth(accessToken).rpc('salvar_meu_perfil_familia', {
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
      p_nome_pai: input.nomePai,
      p_nome_mae: input.nomeMae,
      p_contato_1_nome: input.contatoEmergencia1Nome,
      p_contato_1_telefone: input.contatoEmergencia1Telefone,
      p_contato_2_nome: input.contatoEmergencia2Nome,
      p_contato_2_telefone: input.contatoEmergencia2Telefone,
      p_como_ficou_sabendo: input.comoFicouSabendo,
    });
    if (error) throw mapDatabaseError(error);

    const perfil = await this.getPerfil({ ...usuario, perfilCompleto: true }, accessToken);
    if (!perfil) throw mapDatabaseError({});
    return perfil as PerfilFamilia;
  }
}
