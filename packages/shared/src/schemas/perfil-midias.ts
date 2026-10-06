import { z } from 'zod';

export const TipoDocumentoProfissionalSchema = z.enum([
  'identificacao_frente',
  'identificacao_verso',
  'comprovante_endereco',
  'registro_profissional',
  'comprovante_formacao',
  'certificados_cursos',
]);

export const StatusDocumentoProfissionalSchema = z.enum(['em_analise', 'aprovado', 'rejeitado']);

export const DocumentoProfissionalSchema = z.object({
  id: z.string().uuid(),
  tipo: TipoDocumentoProfissionalSchema,
  status: StatusDocumentoProfissionalSchema,
  motivoRejeicao: z.string().nullable(),
  atualizadoEm: z.string().datetime({ offset: true }),
});

export const DocumentoVerificacaoAdminSchema = DocumentoProfissionalSchema.extend({
  usuarioId: z.string().uuid(),
  profissionalNome: z.string().min(2),
  profissionalEmail: z.string().email(),
  profissionalTipo: z.enum(['cuidador', 'tecnico', 'enfermeiro', 'assistente']),
  arquivoUrl: z.string().url(),
});

export const DocumentoIdParamSchema = z.object({ documentoId: z.string().uuid() });

export const RevisarDocumentoProfissionalBodySchema = z
  .object({
    status: z.enum(['aprovado', 'rejeitado']),
    motivo: z.string().trim().max(1000).default(''),
  })
  .superRefine((value, context) => {
    if (value.status === 'rejeitado' && value.motivo.length < 10) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Informe o motivo da rejeicao com pelo menos 10 caracteres',
        path: ['motivo'],
      });
    }
  });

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
export type StatusDocumentoProfissional = z.infer<typeof StatusDocumentoProfissionalSchema>;
export type DocumentoProfissional = z.infer<typeof DocumentoProfissionalSchema>;
export type DocumentoVerificacaoAdmin = z.infer<typeof DocumentoVerificacaoAdminSchema>;
export type RevisarDocumentoProfissionalBody = z.infer<
  typeof RevisarDocumentoProfissionalBodySchema
>;
export type SolicitarUploadPerfilBody = z.infer<typeof SolicitarUploadPerfilBodySchema>;
export type ConfirmarUploadPerfilBody = z.infer<typeof ConfirmarUploadPerfilBodySchema>;
export type UploadPerfilTicket = z.infer<typeof UploadPerfilTicketSchema>;
