import {
  ConfirmarUploadPerfilBodySchema,
  type PerfilProfissional,
  type SolicitarUploadPerfilBody,
  type UploadPerfilTicket,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';
import { getSupabaseStorage } from '@/lib/supabase-storage';

export async function uploadPerfilMedia(input: SolicitarUploadPerfilBody, file: Blob) {
  const ticketResponse = await api.post<{ data: UploadPerfilTicket }>(
    '/perfil/midias/upload-url',
    input,
  );
  const ticket = ticketResponse.data.data;
  const storage = await getSupabaseStorage();
  const { error } = await storage.storage
    .from(ticket.bucket)
    .uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: input.mimeType });
  if (error) throw new Error('Nao foi possivel enviar o arquivo ao Storage.');

  const confirmation = ConfirmarUploadPerfilBodySchema.parse({ ...input, path: ticket.path });
  const { data } = await api.post<{ data: PerfilProfissional }>(
    '/perfil/midias/confirmar',
    confirmation,
  );
  return data.data;
}
