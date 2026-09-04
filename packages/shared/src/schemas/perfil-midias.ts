import { z } from 'zod';

export const TipoDocumentoProfissionalSchema = z.enum([
  'identificacao_frente',
  'identificacao_verso',
  'comprovante_endereco',
  'registro_profissional',
  'comprovante_formacao',
  'certificados_cursos',
]);

const FotoMimeSchema = z.enum(['image/jpeg', 'image/png', 'image/webp']);
const VideoMimeSchema = z.enum(['video/mp4', 'video/webm', 'video/quicktime']);
const DocumentoMimeSchema = z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

export const SolicitarUploadPerfilBodySchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('foto_ao_vivo'),
    mimeType: FotoMimeSchema,
    tamanhoBytes: z
      .number()
      .int()
      .positive()
      .max(5 * 1024 * 1024),
  }),
  z.object({
    tipo: z.literal('video_apresentacao'),
    mimeType: VideoMimeSchema,
    tamanhoBytes: z
      .number()
      .int()
      .positive()
      .max(150 * 1024 * 1024),
    duracaoSegundos: z.number().int().min(60).max(180),
  }),
  z.object({
    tipo: z.literal('documento'),
    tipoDocumento: TipoDocumentoProfissionalSchema,
    mimeType: DocumentoMimeSchema,
    tamanhoBytes: z
      .number()
      .int()
      .positive()
      .max(10 * 1024 * 1024),
  }),
]);

export const UploadPerfilTicketSchema = z.object({
  bucket: z.enum(['fotos-perfil', 'videos-apresentacao', 'documentos-profissional']),
  path: z.string().min(20).max(500),
  token: z.string().min(20),
});

export const ConfirmarUploadPerfilBodySchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('foto_ao_vivo'),
    path: z.string().min(20).max(500),
    mimeType: FotoMimeSchema,
    tamanhoBytes: z
      .number()
      .int()
      .positive()
      .max(5 * 1024 * 1024),
  }),
  z.object({
    tipo: z.literal('video_apresentacao'),
    path: z.string().min(20).max(500),
    mimeType: VideoMimeSchema,
    tamanhoBytes: z
      .number()
      .int()
      .positive()
      .max(150 * 1024 * 1024),
    duracaoSegundos: z.number().int().min(60).max(180),
  }),
  z.object({
    tipo: z.literal('documento'),
    path: z.string().min(20).max(500),
    tipoDocumento: TipoDocumentoProfissionalSchema,
    mimeType: DocumentoMimeSchema,
    tamanhoBytes: z
      .number()
      .int()
      .positive()
      .max(10 * 1024 * 1024),
  }),
]);

export type TipoDocumentoProfissional = z.infer<typeof TipoDocumentoProfissionalSchema>;
export type SolicitarUploadPerfilBody = z.infer<typeof SolicitarUploadPerfilBodySchema>;
export type ConfirmarUploadPerfilBody = z.infer<typeof ConfirmarUploadPerfilBodySchema>;
export type UploadPerfilTicket = z.infer<typeof UploadPerfilTicketSchema>;
