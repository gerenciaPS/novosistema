import {
  ERROR_CODES,
  ProfissionalPublicoSchema,
  type BuscaProfissionaisQuery,
  type BuscaProfissionaisResponse,
  type ProfissionalPublico,
  type ResultadoBuscaProfissional,
  type Usuario,
} from '@quero-cuidar/shared';

import { supabaseAuth } from '../../config/supabase';
import { AppError } from '../../shared/errors/app-error';
import { calcularDistanciaKm } from './haversine';
import { estaDisponivel } from './professional-availability';
import { codigoPublicoProfissional, correspondeAoTermo } from './professional-search';
import type { ProfissionaisServiceContract } from './profissionais.types';
interface ProfissionalRow {
  id: string;
  usuario_id: string;
  tipo: 'cuidador' | 'tecnico' | 'enfermeiro' | 'assistente';
  categoria_atuacao: 'plantao' | 'assistente';
  profissao: string;
  especialidade: string | null;
  nome_completo: string;
  cidade: string;
  uf: string;
  formacao: string;
  experiencia_anos: number | null;
  experiencia_profissional: string;
  locais_trabalho: string[];
  casos_clinicos: string[];
  cursos: string[];
  especializacoes: string[];
  bio: string;
  modo_trabalho: string;
  valor_hora: number | null;
  valor_plantao: number | null;
  raio_atuacao_km: number | null;
  disponibilidade: ProfissionalPublico['disponibilidade'];
  foto_url: string | null;
  video_apresentacao_url: string | null;
  score: number;
  selo_presenca: 'bronze' | 'prata' | 'ouro' | null;
  total_plantoes: number;
  latitude: number | null;
  longitude: number | null;
}

interface PacienteLocationRow {
  latitude: number;
  longitude: number;
}

function requireFamily(usuario: Usuario) {
  if (usuario.tipo !== 'familia' || !usuario.perfilCompleto) {
    throw new AppError(
      usuario.tipo === 'familia' ? ERROR_CODES.PERFIL_INCOMPLETO : ERROR_CODES.ACESSO_NEGADO,
      'Somente uma familia com perfil completo pode buscar profissionais.',
      403,
    );
  }
}

function dataError() {
  return new AppError(
    ERROR_CODES.SERVICO_DADOS_INDISPONIVEL,
    'Nao foi possivel consultar os profissionais.',
    503,
  );
}

function notFound() {
  return new AppError(ERROR_CODES.PROFISSIONAL_NAO_ENCONTRADO, 'Profissional nao encontrado.', 404);
}

async function signedUrl(accessToken: string, bucket: string, path: string | null) {
  if (!path) return null;
  const { data, error } = await supabaseAuth(accessToken)
    .storage.from(bucket)
    .createSignedUrl(path, 3600);
  return error ? null : data.signedUrl;
}

async function mapPublic(row: ProfissionalRow, accessToken: string): Promise<ProfissionalPublico> {
  const [fotoUrl, videoApresentacaoUrl] = await Promise.all([
    signedUrl(accessToken, 'fotos-perfil', row.foto_url),
    signedUrl(accessToken, 'videos-apresentacao', row.video_apresentacao_url),
  ]);
  const tipo = row.tipo;
  return ProfissionalPublicoSchema.parse({
    id: row.id,
    usuarioId: row.usuario_id,
    codigoPublico: codigoPublicoProfissional(row.usuario_id),
    tipo,
    categoriaAtuacao: row.categoria_atuacao,
    profissao: row.profissao,
    profissaoAssistente: tipo === 'assistente' ? row.profissao : undefined,
    especialidade: row.especialidade,
    nomeCompleto: row.nome_completo,
    cidade: row.cidade,
    uf: row.uf.trim(),
    formacao: row.formacao,
    experienciaAnos: row.experiencia_anos ?? 0,
    experienciaProfissional: row.experiencia_profissional,
    locaisTrabalho: row.locais_trabalho,
    casosClinicos: row.casos_clinicos,
    cursos: row.cursos,
    especializacoes: row.especializacoes,
    bio: row.bio,
    modoTrabalho: row.modo_trabalho,
    valorHora: row.valor_hora === null ? null : Number(row.valor_hora),
    valorPlantao: row.valor_plantao === null ? null : Number(row.valor_plantao),
    raioAtuacaoKm: row.raio_atuacao_km,
    disponibilidade: row.disponibilidade,
    fotoUrl,
    videoApresentacaoUrl,
    score: Number(row.score),
    selo: row.selo_presenca,
    totalPlantoes: row.total_plantoes,
    participaPlantoes: row.categoria_atuacao === 'plantao',
  });
}

function price(profissional: ProfissionalPublico) {
  return profissional.valorHora ?? profissional.valorPlantao ?? Number.POSITIVE_INFINITY;
}

function matchesDistance(result: ResultadoBuscaProfissional, filtros: BuscaProfissionaisQuery) {
  if (result.distanciaKm === null) return false;
  const professionalRadius = result.profissional.raioAtuacaoKm ?? 200;
  return result.distanciaKm <= Math.min(filtros.distanciaMaxKm, professionalRadius);
}

function matchesTypeAndPrice(result: ResultadoBuscaProfissional, filtros: BuscaProfissionaisQuery) {
  const professionalPrice = price(result.profissional);
  return (
    (!filtros.tipo || result.profissional.tipo === filtros.tipo) &&
    (filtros.valorMin === undefined || professionalPrice >= filtros.valorMin) &&
    (filtros.valorMax === undefined || professionalPrice <= filtros.valorMax)
  );
}

function matchesEvaluation(result: ResultadoBuscaProfissional, filtros: BuscaProfissionaisQuery) {
  return (
    (filtros.notaMin === undefined || result.profissional.score >= filtros.notaMin) &&
    (!filtros.selo || result.profissional.selo === filtros.selo)
  );
}

function matchesPreferences(result: ResultadoBuscaProfissional, filtros: BuscaProfissionaisQuery) {
  return (
    (!filtros.apenasFavoritos || result.favorito) &&
    (!filtros.apenasPlantoes || result.profissional.participaPlantoes) &&
    (!filtros.apenasDisponiveis || result.disponivel) &&
    correspondeAoTermo(result.profissional, filtros.termo)
  );
}

export class ProfissionaisService implements ProfissionaisServiceContract {
  private async rows(accessToken: string, experiencia?: string) {
    const { data, error } = await supabaseAuth(accessToken).rpc('listar_profissionais_publicos', {
      p_experiencia: experiencia ?? null,
    });
    if (error) throw dataError();
    return (data ?? []) as ProfissionalRow[];
  }

  private async favoriteIds(accessToken: string, familyId: string) {
    const { data, error } = await supabaseAuth(accessToken)
      .from('favoritos')
      .select('profissional_id')
      .eq('familia_id', familyId)
      .returns<Array<{ profissional_id: string }>>();
    if (error) throw dataError();
    return new Set((data ?? []).map((item) => item.profissional_id));
  }

  async buscar(
    usuario: Usuario,
    accessToken: string,
    filtros: BuscaProfissionaisQuery,
  ): Promise<BuscaProfissionaisResponse> {
    requireFamily(usuario);
    const client = supabaseAuth(accessToken);
    const { data: patient, error } = await client
      .from('pacientes')
      .select('latitude,longitude')
      .eq('id', filtros.pacienteId)
      .eq('familia_id', usuario.id)
      .is('deletado_em', null)
      .maybeSingle<PacienteLocationRow>();
    if (error) throw dataError();
    if (!patient) {
      throw new AppError(
        ERROR_CODES.PACIENTE_NAO_ENCONTRADO,
        'Cliente assistido nao encontrado.',
        404,
      );
    }

    const [rows, favoriteIds] = await Promise.all([
      this.rows(accessToken, filtros.experiencia),
      this.favoriteIds(accessToken, usuario.id),
    ]);
    const fimBusca = filtros.disponibilidadeEm
      ? (filtros.disponibilidadeAte ??
        new Date(new Date(filtros.disponibilidadeEm).getTime() + 60_000).toISOString())
      : undefined;
    let conflitos = new Set<string>();
    if (filtros.disponibilidadeEm && fimBusca) {
      const { data, error: conflictError } = await client.rpc('profissionais_com_conflito_busca', {
        p_profissional_ids: rows.map((row) => row.usuario_id),
        p_inicio: filtros.disponibilidadeEm,
        p_fim: fimBusca,
      });
      if (conflictError) throw dataError();
      conflitos = new Set((data ?? []) as string[]);
    }
    const mapped = await Promise.all(
      rows.map(async (row) => {
        const profissional = await mapPublic(row, accessToken);
        const atendeDisponibilidade = estaDisponivel(
          profissional,
          filtros.disponibilidadeEm,
          filtros.disponibilidadeAte,
        );
        const conflitoAgenda = conflitos.has(row.usuario_id);
        const distanciaKm =
          row.latitude === null || row.longitude === null
            ? null
            : calcularDistanciaKm(patient, {
                latitude: Number(row.latitude),
                longitude: Number(row.longitude),
              });
        return {
          profissional,
          distanciaKm,
          disponivel: atendeDisponibilidade && !conflitoAgenda,
          motivoIndisponibilidade: conflitoAgenda
            ? ('conflito_agenda' as const)
            : atendeDisponibilidade
              ? null
              : ('fora_disponibilidade' as const),
          favorito: favoriteIds.has(row.usuario_id),
        };
      }),
    );

    const filtered = mapped.filter((result) => {
      return (
        matchesDistance(result, filtros) &&
        matchesTypeAndPrice(result, filtros) &&
        matchesEvaluation(result, filtros) &&
        matchesPreferences(result, filtros)
      );
    });

    filtered.sort((first, second) => {
      if (filtros.ordenarPor === 'distancia') return first.distanciaKm! - second.distanciaKm!;
      if (filtros.ordenarPor === 'valor')
        return price(first.profissional) - price(second.profissional);
      return (
        second.profissional.score - first.profissional.score ||
        Number(second.favorito) - Number(first.favorito)
      );
    });

    const start = (filtros.pagina - 1) * filtros.tamanhoPagina;
    return {
      data: filtered.slice(start, start + filtros.tamanhoPagina),
      paginacao: {
        pagina: filtros.pagina,
        tamanhoPagina: filtros.tamanhoPagina,
        total: filtered.length,
        totalPaginas: Math.ceil(filtered.length / filtros.tamanhoPagina),
      },
    };
  }

  async detalhar(usuario: Usuario, accessToken: string, profissionalId: string) {
    requireFamily(usuario);
    const [rows, favorites] = await Promise.all([
      this.rows(accessToken),
      this.favoriteIds(accessToken, usuario.id),
    ]);
    const row = rows.find((item) => item.usuario_id === profissionalId);
    if (!row) throw notFound();
    return {
      profissional: await mapPublic(row, accessToken),
      favorito: favorites.has(profissionalId),
    };
  }

  async listarFavoritos(usuario: Usuario, accessToken: string) {
    requireFamily(usuario);
    const [rows, favorites] = await Promise.all([
      this.rows(accessToken),
      this.favoriteIds(accessToken, usuario.id),
    ]);
    return Promise.all(
      rows.filter((row) => favorites.has(row.usuario_id)).map((row) => mapPublic(row, accessToken)),
    );
  }

  async favoritar(usuario: Usuario, accessToken: string, profissionalId: string) {
    await this.detalhar(usuario, accessToken, profissionalId);
    const { error } = await supabaseAuth(accessToken)
      .from('favoritos')
      .insert({ familia_id: usuario.id, profissional_id: profissionalId });
    if (error && error.code !== '23505') throw dataError();
  }

  async desfavoritar(usuario: Usuario, accessToken: string, profissionalId: string) {
    requireFamily(usuario);
    const { error } = await supabaseAuth(accessToken)
      .from('favoritos')
      .delete()
      .eq('familia_id', usuario.id)
      .eq('profissional_id', profissionalId);
    if (error) throw dataError();
  }
}
