/* eslint-disable max-lines -- CRUD mapping stays centralized while media and measurements remain delegated. */
import {
  CriarPacienteBodySchema,
  ERROR_CODES,
  PacienteSchema,
  sugerirTipoProntuario,
  type AtualizarPacienteBody,
  type CriarMedicaoPacienteBody,
  type CriarPacienteBody,
  type Paciente,
  type SolicitarFotoPacienteBody,
  type SolicitarTransferenciaPacienteBody,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import { NominatimGeocodificador, type Geocodificador } from './geocodificador';
import {
  confirmarFotoPaciente,
  removerFotoPaciente,
  solicitarUploadFotoPaciente,
} from './paciente-foto.service';
import {
  criarMedicaoPaciente,
  excluirMedicaoPaciente,
  listarMedicoesPaciente,
} from './paciente-medicoes.service';
import type { PacientesServiceContract } from './pacientes.types';
import {
  cancelarTransferenciaPaciente,
  listarTransferenciasPaciente,
  responderTransferenciaPaciente,
  solicitarTransferenciaPaciente,
} from './paciente-transferencia.service';

interface PacienteRow {
  id: string;
  familia_id: string;
  nome_completo: string;
  cpf: string;
  rg: string;
  data_nascimento: string;
  sexo: Paciente['sexo'];
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  cidade: string;
  uf: string;
  latitude: number;
  longitude: number;
  motivo_cuidado: string;
  diagnostico: string | null;
  peso: number | null;
  altura: number | null;
  imc: number | null;
  plano_saude: string | null;
  medico_assistente: string | null;
  alergias: string | null;
  medicamentos_uso: string | null;
  responsavel_nome: string;
  responsavel_parentesco: string;
  contato_emergencia_1_nome: string;
  contato_emergencia_1_telefone: string;
  contato_emergencia_2_nome: string | null;
  contato_emergencia_2_telefone: string | null;
  tipo_prontuario: Paciente['tipoProntuario'];
  foto_url: string | null;
  criado_em: string;
  atualizado_em: string;
}

function requireFamily(usuario: Usuario) {
  if (usuario.tipo !== 'familia') {
    throw new AppError(
      ERROR_CODES.ACESSO_NEGADO,
      'Somente a familia pode gerenciar clientes assistidos.',
      403,
    );
  }
  if (!usuario.perfilCompleto) {
    throw new AppError(
      ERROR_CODES.PERFIL_INCOMPLETO,
      'Complete o perfil familiar antes de cadastrar um cliente assistido.',
      403,
    );
  }
}

function dataError(error?: { code?: string }) {
  if (error?.code === '23505') {
    return new AppError(
      ERROR_CODES.CPF_PACIENTE_JA_CADASTRADO,
      'Este CPF ja pertence a outro cliente assistido.',
      409,
    );
  }
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel acessar os clientes assistidos.',
    503,
  );
}

function notFound() {
  return new AppError(
    ERROR_CODES.PACIENTE_NAO_ENCONTRADO,
    'Cliente assistido nao encontrado.',
    404,
  );
}

function mapRow(row: PacienteRow, fotoUrl: string | null) {
  return PacienteSchema.parse({
    id: row.id,
    familiaId: row.familia_id,
    nomeCompleto: row.nome_completo,
    cpf: row.cpf.trim(),
    rg: row.rg,
    dataNascimento: row.data_nascimento,
    sexo: row.sexo,
    cep: row.cep.trim(),
    logradouro: row.logradouro,
    numero: row.numero,
    complemento: row.complemento ?? '',
    bairro: row.bairro,
    cidade: row.cidade,
    uf: row.uf.trim(),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    motivoCuidado: row.motivo_cuidado,
    diagnostico: row.diagnostico ?? '',
    peso: row.peso === null ? undefined : Number(row.peso),
    altura: row.altura === null ? undefined : Number(row.altura),
    imc: row.imc === null ? null : Number(row.imc),
    planoSaude: row.plano_saude ?? '',
    medicoAssistente: row.medico_assistente ?? '',
    alergias: row.alergias ?? '',
    medicamentosUso: row.medicamentos_uso ?? '',
    responsavelNome: row.responsavel_nome,
    responsavelParentesco: row.responsavel_parentesco,
    contatoEmergencia1Nome: row.contato_emergencia_1_nome,
    contatoEmergencia1Telefone: row.contato_emergencia_1_telefone,
    contatoEmergencia2Nome: row.contato_emergencia_2_nome ?? '',
    contatoEmergencia2Telefone: row.contato_emergencia_2_telefone ?? '',
    tipoProntuario: row.tipo_prontuario,
    fotoUrl,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
  });
}

async function mapRowWithPhoto(accessToken: string, row: PacienteRow) {
  if (!row.foto_url) return mapRow(row, null);
  const { data, error } = await supabaseAuth(accessToken)
    .storage.from('fotos-pacientes')
    .createSignedUrl(row.foto_url, 3600);
  return mapRow(row, error ? null : data.signedUrl);
}

function dbPayload(
  input: CriarPacienteBody,
  familiaId: string,
  coordenadas: { latitude: number; longitude: number },
) {
  return {
    familia_id: familiaId,
    nome_completo: input.nomeCompleto,
    cpf: input.cpf,
    rg: input.rg,
    data_nascimento: input.dataNascimento,
    sexo: input.sexo,
    cep: input.cep,
    logradouro: input.logradouro,
    numero: input.numero,
    complemento: input.complemento || null,
    bairro: input.bairro,
    cidade: input.cidade,
    uf: input.uf,
    ...coordenadas,
    motivo_cuidado: input.motivoCuidado,
    diagnostico: input.diagnostico || null,
    peso: input.peso ?? null,
    altura: input.altura ?? null,
    plano_saude: input.planoSaude || null,
    medico_assistente: input.medicoAssistente || null,
    alergias: input.alergias || null,
    medicamentos_uso: input.medicamentosUso || null,
    responsavel_nome: input.responsavelNome,
    responsavel_parentesco: input.responsavelParentesco,
    contato_emergencia_1_nome: input.contatoEmergencia1Nome,
    contato_emergencia_1_telefone: input.contatoEmergencia1Telefone,
    contato_emergencia_2_nome: input.contatoEmergencia2Nome || null,
    contato_emergencia_2_telefone: input.contatoEmergencia2Telefone || null,
    tipo_prontuario:
      input.tipoProntuario ??
      sugerirTipoProntuario({
        motivoCuidado: input.motivoCuidado,
        diagnostico: input.diagnostico,
        medicamentosUso: input.medicamentosUso,
      }),
  };
}

function formFromPaciente(paciente: Paciente): CriarPacienteBody {
  return {
    nomeCompleto: paciente.nomeCompleto,
    cpf: paciente.cpf,
    rg: paciente.rg,
    dataNascimento: paciente.dataNascimento,
    sexo: paciente.sexo,
    cep: paciente.cep,
    logradouro: paciente.logradouro,
    numero: paciente.numero,
    complemento: paciente.complemento,
    bairro: paciente.bairro,
    cidade: paciente.cidade,
    uf: paciente.uf,
    motivoCuidado: paciente.motivoCuidado,
    diagnostico: paciente.diagnostico,
    peso: paciente.peso,
    altura: paciente.altura,
    planoSaude: paciente.planoSaude,
    medicoAssistente: paciente.medicoAssistente,
    alergias: paciente.alergias,
    medicamentosUso: paciente.medicamentosUso,
    responsavelNome: paciente.responsavelNome,
    responsavelParentesco: paciente.responsavelParentesco,
    contatoEmergencia1Nome: paciente.contatoEmergencia1Nome,
    contatoEmergencia1Telefone: paciente.contatoEmergencia1Telefone,
    contatoEmergencia2Nome: paciente.contatoEmergencia2Nome,
    contatoEmergencia2Telefone: paciente.contatoEmergencia2Telefone,
    tipoProntuario: paciente.tipoProntuario,
  };
}

const enderecoFields = new Set(['cep', 'logradouro', 'numero', 'bairro', 'cidade', 'uf']);
export class PacientesService implements PacientesServiceContract {
  constructor(private readonly geocodificador: Geocodificador = new NominatimGeocodificador()) {}

  private ownership(usuario: Usuario, accessToken: string, pacienteId: string) {
    return () => this.buscar(usuario, accessToken, pacienteId);
  }

  listarTransferencias(usuario: Usuario, accessToken: string) {
    return listarTransferenciasPaciente(usuario, accessToken);
  }

  solicitarTransferencia(
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: SolicitarTransferenciaPacienteBody,
  ) {
    return solicitarTransferenciaPaciente(usuario, accessToken, pacienteId, input);
  }

  responderTransferencia(
    usuario: Usuario,
    accessToken: string,
    transferenciaId: string,
    aceitar: boolean,
  ) {
    return responderTransferenciaPaciente(usuario, accessToken, transferenciaId, aceitar);
  }

  cancelarTransferencia(usuario: Usuario, accessToken: string, transferenciaId: string) {
    return cancelarTransferenciaPaciente(usuario, accessToken, transferenciaId);
  }

  async criar(usuario: Usuario, accessToken: string, input: CriarPacienteBody) {
    requireFamily(usuario);
    const coordenadas = await this.geocodificador.localizar(input);
    const { data, error } = await supabaseAuth(accessToken)
      .from('pacientes')
      .insert(dbPayload(input, usuario.id, coordenadas))
      .select('*')
      .single<PacienteRow>();
    if (error || !data) throw dataError(error);
    return mapRowWithPhoto(accessToken, data);
  }

  async listar(usuario: Usuario, accessToken: string) {
    requireFamily(usuario);
    const { data, error } = await supabaseAuth(accessToken)
      .from('pacientes')
      .select('*')
      .eq('familia_id', usuario.id)
      .is('deletado_em', null)
      .order('criado_em', { ascending: false })
      .returns<PacienteRow[]>();
    if (error) throw dataError(error);
    return Promise.all((data ?? []).map((row) => mapRowWithPhoto(accessToken, row)));
  }

  async buscar(usuario: Usuario, accessToken: string, pacienteId: string) {
    requireFamily(usuario);
    const { data, error } = await supabaseAuth(accessToken)
      .from('pacientes')
      .select('*')
      .eq('id', pacienteId)
      .eq('familia_id', usuario.id)
      .is('deletado_em', null)
      .maybeSingle<PacienteRow>();
    if (error) throw dataError(error);
    if (!data) throw notFound();
    return mapRowWithPhoto(accessToken, data);
  }

  async atualizar(
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    patch: AtualizarPacienteBody,
  ) {
    const atual = await this.buscar(usuario, accessToken, pacienteId);
    const input = CriarPacienteBodySchema.parse({ ...formFromPaciente(atual), ...patch });
    const mudouEndereco = Object.keys(patch).some((field) => enderecoFields.has(field));
    const coordenadas = mudouEndereco
      ? await this.geocodificador.localizar(input)
      : { latitude: atual.latitude, longitude: atual.longitude };
    const { data, error } = await supabaseAuth(accessToken)
      .from('pacientes')
      .update(dbPayload(input, usuario.id, coordenadas))
      .eq('id', pacienteId)
      .eq('familia_id', usuario.id)
      .is('deletado_em', null)
      .select('*')
      .maybeSingle<PacienteRow>();
    if (error) throw dataError(error);
    if (!data) throw notFound();
    return mapRowWithPhoto(accessToken, data);
  }

  async excluir(usuario: Usuario, accessToken: string, pacienteId: string) {
    requireFamily(usuario);
    const { error } = await supabaseAuth(accessToken).rpc('excluir_paciente', {
      p_paciente_id: pacienteId,
    });
    if (error?.code === 'P0002') throw notFound();
    if (error) throw dataError(error);
  }

  async solicitarUploadFoto(
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: SolicitarFotoPacienteBody,
  ) {
    return solicitarUploadFotoPaciente(
      usuario,
      accessToken,
      pacienteId,
      input,
      this.ownership(usuario, accessToken, pacienteId),
    );
  }

  async confirmarFoto(
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: SolicitarFotoPacienteBody & { path: string },
  ) {
    return confirmarFotoPaciente(
      usuario,
      accessToken,
      pacienteId,
      input,
      this.ownership(usuario, accessToken, pacienteId),
    );
  }

  async removerFoto(usuario: Usuario, accessToken: string, pacienteId: string) {
    return removerFotoPaciente(
      accessToken,
      pacienteId,
      this.ownership(usuario, accessToken, pacienteId),
    );
  }

  async listarMedicoes(usuario: Usuario, accessToken: string, pacienteId: string) {
    return listarMedicoesPaciente(
      accessToken,
      pacienteId,
      this.ownership(usuario, accessToken, pacienteId),
    );
  }

  async criarMedicao(
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: CriarMedicaoPacienteBody,
  ) {
    return criarMedicaoPaciente(
      accessToken,
      pacienteId,
      input,
      this.ownership(usuario, accessToken, pacienteId),
    );
  }

  async excluirMedicao(
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    medicaoId: string,
  ) {
    return excluirMedicaoPaciente(
      accessToken,
      pacienteId,
      medicaoId,
      this.ownership(usuario, accessToken, pacienteId),
    );
  }
}
