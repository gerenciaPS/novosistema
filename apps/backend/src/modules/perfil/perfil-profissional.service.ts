import {
  ERROR_CODES,
  PerfilProfissionalSchema,
  type Disponibilidade,
  type PerfilProfissional,
  type SalvarPerfilProfissionalBody,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { logger } from '../../config/logger';
import { AppError } from '../../shared/errors/app-error';
import { NominatimGeocodificador } from '../pacientes/geocodificador';
import { buildProfessionalRpcPayload } from './perfil-profissional-rpc';

interface ProfissionalRow {
  id: string;
  usuario_id: string;
  cpf: string;
  nome_completo: string;
  rg: string;
  data_nascimento: string;
  telefone: string;
  categoria_atuacao: 'plantao' | 'assistente';
  profissao: string;
  outra_profissao: string | null;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  cidade: string;
  uf: string;
  registro_profissional: string | null;
  conselho: string | null;
  uf_conselho: string | null;
  categoria_registro: string | null;
  situacao_registro: string | null;
  validade_registro: string | null;
  especialidade: string | null;
  experiencia_anos: number | null;
  formacao: string;
  experiencia_profissional: string;
  locais_trabalho: string[];
  casos_clinicos: string[];
  cursos: string[];
  especializacoes: string[];
  referencias_profissionais: PerfilProfissional['referenciasProfissionais'];
  foto_url: string | null;
  video_apresentacao_url: string | null;
  bio: string;
  modo_trabalho: string;
  valor_hora: number | null;
  valor_plantao: number | null;
  raio_atuacao_km: number;
  disponibilidade: Disponibilidade;
}

interface DocumentoRow {
  id: string;
  tipo: string;
  status: 'em_analise' | 'aprovado' | 'rejeitado';
  motivo_rejeicao: string | null;
  atualizado_em: string;
}

const DOCUMENTOS_BASE = [
  'identificacao_frente',
  'identificacao_verso',
  'comprovante_endereco',
] as const;

function dataError(error: { code?: string }) {
  if (error.code === '23505') {
    return new AppError(
      ERROR_CODES.CPF_JA_CADASTRADO,
      'Este CPF ja esta vinculado a outra conta.',
      409,
    );
  }
  if (error.code === '42501') {
    return new AppError(
      ERROR_CODES.ACESSO_NEGADO,
      'O tipo profissional nao corresponde a conta.',
      403,
    );
  }
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel salvar o perfil profissional.',
    503,
  );
}

function cuidadorQualification() {
  return {
    tipo: 'cuidador' as const,
    categoriaAtuacao: 'plantao' as const,
    profissao: 'cuidador' as const,
  };
}

function corenQualification(row: ProfissionalRow) {
  return {
    registroProfissional: row.registro_profissional,
    conselho: 'COREN' as const,
    ufConselho: row.uf_conselho,
    categoriaRegistro: row.categoria_registro,
    situacaoRegistro: row.situacao_registro,
    validadeRegistro: row.validade_registro ?? '',
  };
}

function enfermeiroQualification(row: ProfissionalRow) {
  return {
    tipo: 'enfermeiro' as const,
    categoriaAtuacao: 'plantao' as const,
    profissao: 'enfermeiro' as const,
    ...corenQualification(row),
    especializacoes: row.especializacoes,
  };
}

function tecnicoQualification(row: ProfissionalRow) {
  return {
    tipo: 'tecnico' as const,
    categoriaAtuacao: 'plantao' as const,
    profissao: 'tecnico_enfermagem' as const,
    ...corenQualification(row),
  };
}

function assistenteQualification(row: ProfissionalRow) {
  return {
    tipo: 'assistente' as const,
    categoriaAtuacao: 'assistente' as const,
    profissaoAssistente: row.profissao,
    outraProfissao: row.outra_profissao ?? '',
    registroProfissional: row.registro_profissional ?? '',
    conselho: row.conselho ?? 'SEM_CONSELHO',
    ufConselho: row.uf_conselho ?? '',
    categoriaRegistro: row.categoria_registro ?? '',
    situacaoRegistro: row.situacao_registro ?? '',
    validadeRegistro: row.validade_registro ?? '',
    especialidade: row.especialidade,
  };
}

const qualificationMappers = {
  cuidador: (_row: ProfissionalRow) => cuidadorQualification(),
  enfermeiro: enfermeiroQualification,
  tecnico: tecnicoQualification,
  assistente: assistenteQualification,
};

function qualification(row: ProfissionalRow, tipo: Usuario['tipo']) {
  const mapper = qualificationMappers[tipo as keyof typeof qualificationMappers];
  return (mapper ?? assistenteQualification)(row);
}

async function signedUrl(accessToken: string, bucket: string, path: string | null) {
  if (!path) return null;
  const { data, error } = await supabaseAuth(accessToken)
    .storage.from(bucket)
    .createSignedUrl(path, 3600);
  if (error) throw dataError({});
  return data.signedUrl;
}

async function mediaState(row: ProfissionalRow, usuario: Usuario, accessToken: string) {
  const { data, error } = await supabaseAuth(accessToken)
    .from('documentos_profissional')
    .select('id,tipo,status,motivo_rejeicao,atualizado_em')
    .eq('usuario_id', usuario.id)
    .returns<DocumentoRow[]>();
  if (error) throw dataError(error);

  const documentosRegistrados = data ?? [];
  const enviados = new Set(documentosRegistrados.map((item) => item.tipo));
  const aprovados = new Set(
    documentosRegistrados.filter((item) => item.status === 'aprovado').map((item) => item.tipo),
  );
  const exigeRegistro = row.conselho && row.conselho !== 'SEM_CONSELHO';
  const documentos = [...DOCUMENTOS_BASE, ...(exigeRegistro ? ['registro_profissional'] : [])];
  const pendencias = [
    ...(row.foto_url ? [] : ['foto_ao_vivo']),
    ...(row.video_apresentacao_url ? [] : ['video_apresentacao']),
    ...documentos
      .filter((tipo) => !aprovados.has(tipo))
      .map((tipo) => {
        const registrado = documentosRegistrados.find((item) => item.tipo === tipo);
        return registrado
          ? `documento_${registrado.status}:${tipo}`
          : `documento_nao_enviado:${tipo}`;
      }),
  ];
  const [fotoUrl, videoApresentacaoUrl] = await Promise.all([
    signedUrl(accessToken, 'fotos-perfil', row.foto_url),
    signedUrl(accessToken, 'videos-apresentacao', row.video_apresentacao_url),
  ]);
  return {
    pendencias,
    fotoUrl,
    videoApresentacaoUrl,
    documentosEnviados: [...enviados],
    documentos: documentosRegistrados.map((item) => ({
      id: item.id,
      tipo: item.tipo,
      status: item.status,
      motivoRejeicao: item.motivo_rejeicao,
      atualizadoEm: item.atualizado_em,
    })),
  };
}

async function mapRow(row: ProfissionalRow, usuario: Usuario, accessToken: string) {
  const media = await mediaState(row, usuario, accessToken);
  return PerfilProfissionalSchema.parse({
    id: row.id,
    usuarioId: row.usuario_id,
    nomeCompleto: row.nome_completo,
    cpf: row.cpf.trim(),
    rg: row.rg,
    dataNascimento: row.data_nascimento,
    telefone: row.telefone,
    email: usuario.email,
    cep: row.cep.trim(),
    logradouro: row.logradouro,
    numero: row.numero,
    complemento: row.complemento ?? '',
    bairro: row.bairro,
    cidade: row.cidade,
    uf: row.uf.trim(),
    formacao: row.formacao,
    experienciaAnos: row.experiencia_anos ?? 0,
    experienciaProfissional: row.experiencia_profissional,
    locaisTrabalho: row.locais_trabalho,
    casosClinicos: row.casos_clinicos,
    cursos: row.cursos,
    referenciasProfissionais: row.referencias_profissionais,
    bio: row.bio,
    modoTrabalho: row.modo_trabalho,
    valorHora: row.valor_hora ?? undefined,
    valorPlantao: row.valor_plantao ?? undefined,
    raioAtuacaoKm: row.raio_atuacao_km,
    disponibilidade: row.disponibilidade,
    fotoUrl: media.fotoUrl,
    videoApresentacaoUrl: media.videoApresentacaoUrl,
    perfilCompleto: media.pendencias.length === 0,
    participaPlantoes: row.categoria_atuacao === 'plantao',
    documentosEnviados: media.documentosEnviados,
    documentos: media.documentos,
    pendencias: media.pendencias,
    ...qualification(row, usuario.tipo),
  });
}

export async function getPerfilProfissional(usuario: Usuario, accessToken: string) {
  const { data, error } = await supabaseAuth(accessToken)
    .from('perfis_profissional')
    .select('*')
    .eq('usuario_id', usuario.id)
    .maybeSingle<ProfissionalRow>();
  if (error) throw dataError(error);
  return data ? mapRow(data, usuario, accessToken) : null;
}

export async function salvarPerfilProfissional(
  usuario: Usuario,
  accessToken: string,
  input: SalvarPerfilProfissionalBody,
) {
  if (usuario.tipo !== input.tipo) {
    throw new AppError(
      ERROR_CODES.ACESSO_NEGADO,
      'O tipo profissional nao corresponde a conta.',
      403,
    );
  }

  const client = supabaseAuth(accessToken);
  const { error } = await client.rpc(
    'salvar_meu_perfil_profissional_v2',
    buildProfessionalRpcPayload(input),
  );
  if (error) throw dataError(error);

  try {
    const coordenadas = await new NominatimGeocodificador().localizar(input);
    const { error: coordinateError } = await client.rpc(
      'atualizar_minhas_coordenadas_profissionais',
      { p_latitude: coordenadas.latitude, p_longitude: coordenadas.longitude },
    );
    if (coordinateError) throw coordinateError;
  } catch {
    logger.warn({ usuarioId: usuario.id }, 'Coordenadas do perfil profissional pendentes');
  }

  const perfil = await getPerfilProfissional(usuario, accessToken);
  if (!perfil) throw dataError({});
  return perfil;
}
