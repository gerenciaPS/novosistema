import type {
  AtualizarProntuarioMinimoBody,
  EventoPresenca,
  ProntuarioMinimo,
  RegistrarCheckoutBody,
  RegistrarPresencaBody,
  SolicitarCheckoutExcepcionalBody,
  SolicitarPresencaExcepcionalBody,
  SolicitacaoPresencaExcepcional,
  TipoPresenca,
  UploadPresencaTicket,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';
import { getSupabaseStorage } from '@/lib/supabase-storage';

export interface LocalizacaoCapturada {
  latitude: number;
  longitude: number;
  precisaoMetros?: number;
}

export function obterLocalizacaoAtual() {
  return new Promise<LocalizacaoCapturada>((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('A geolocalizacao nao esta disponivel neste navegador.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          precisaoMetros: position.coords.accuracy,
        }),
      () => reject(new Error('Permita o acesso a localizacao para registrar a presenca.')),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );
  });
}

async function enviarFoto(plantaoId: string, tipo: TipoPresenca, foto: Blob) {
  const mimeType =
    foto.type === 'image/png' || foto.type === 'image/webp' ? foto.type : 'image/jpeg';
  const { data } = await api.post<{ data: UploadPresencaTicket }>(
    `/plantoes/${plantaoId}/presenca/upload`,
    { tipo, mimeType, tamanhoBytes: foto.size },
  );
  const ticket = data.data;
  const storage = await getSupabaseStorage();
  const { error } = await storage.storage
    .from(ticket.bucket)
    .uploadToSignedUrl(ticket.path, ticket.token, foto, { contentType: mimeType });
  if (error) throw new Error('Nao foi possivel enviar a foto ao vivo.');
  return ticket.path;
}

function dispositivoInfo() {
  return {
    userAgent: navigator.userAgent.slice(0, 500),
    plataforma: 'web',
  };
}

export async function registrarPresenca(input: {
  plantaoId: string;
  tipo: TipoPresenca;
  foto: Blob;
  localizacao: LocalizacaoCapturada;
  assinaturaPin?: string;
}) {
  const fotoPath = await enviarFoto(input.plantaoId, input.tipo, input.foto);
  const body: RegistrarPresencaBody | RegistrarCheckoutBody = {
    fotoPath,
    ...input.localizacao,
    dispositivoInfo: dispositivoInfo(),
    ...(input.tipo === 'checkout' ? { assinaturaPin: input.assinaturaPin ?? '' } : {}),
  };
  const { data } = await api.post<{ data: EventoPresenca }>(
    `/plantoes/${input.plantaoId}/${input.tipo}`,
    body,
  );
  return data.data;
}

export async function solicitarPresencaExcepcional(input: {
  plantaoId: string;
  tipo: TipoPresenca;
  foto: Blob;
  localizacao: LocalizacaoCapturada;
  motivo: string;
  assinaturaPin?: string;
}) {
  const fotoPath = await enviarFoto(input.plantaoId, input.tipo, input.foto);
  const body: SolicitarPresencaExcepcionalBody | SolicitarCheckoutExcepcionalBody = {
    fotoPath,
    ...input.localizacao,
    motivo: input.motivo,
    dispositivoInfo: dispositivoInfo(),
    ...(input.tipo === 'checkout' ? { assinaturaPin: input.assinaturaPin ?? '' } : {}),
  };
  const { data } = await api.post<{ data: SolicitacaoPresencaExcepcional }>(
    `/plantoes/${input.plantaoId}/${input.tipo}-excepcional`,
    body,
  );
  return data.data;
}

export async function listarEventosPresenca(plantaoId: string) {
  const { data } = await api.get<{ data: EventoPresenca[] }>(
    `/plantoes/${plantaoId}/eventos-presenca`,
  );
  return data.data;
}

export async function listarSolicitacoesPresenca(plantaoId: string) {
  const { data } = await api.get<{ data: SolicitacaoPresencaExcepcional[] }>(
    `/plantoes/${plantaoId}/solicitacoes-presenca`,
  );
  return data.data;
}

export async function responderSolicitacaoPresenca(id: string, aprovar: boolean) {
  const acao = aprovar ? 'aprovar' : 'recusar';
  const { data } = await api.post<{ data: SolicitacaoPresencaExcepcional }>(
    `/solicitacoes-presenca/${id}/${acao}`,
  );
  return data.data;
}

export async function buscarProntuarioMinimo(plantaoId: string) {
  const { data } = await api.get<{ data: ProntuarioMinimo }>(
    `/plantoes/${plantaoId}/prontuario-minimo`,
  );
  return data.data;
}

export async function atualizarProntuarioMinimo(
  plantaoId: string,
  input: AtualizarProntuarioMinimoBody,
) {
  const { data } = await api.put<{ data: ProntuarioMinimo }>(
    `/plantoes/${plantaoId}/prontuario-minimo`,
    input,
  );
  return data.data;
}
