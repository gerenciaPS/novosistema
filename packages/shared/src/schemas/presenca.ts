import { z } from 'zod';

const DateTimeSchema = z.string().datetime({ offset: true });
const FotoMimeSchema = z.enum(['image/jpeg', 'image/png', 'image/webp']);
const FotoPathSchema = z.string().min(20).max(500);
const LatitudeSchema = z.number().finite().min(-90).max(90);
const LongitudeSchema = z.number().finite().min(-180).max(180);

export const TipoPresencaSchema = z.enum(['checkin', 'checkout']);
export const TipoEventoPresencaSchema = z.enum([
  'checkin',
  'checkout',
  'checkin_excepcional',
  'checkout_excepcional',
]);
export const StatusSolicitacaoPresencaSchema = z.enum([
  'pendente',
  'aprovada',
  'recusada',
  'expirada',
]);
export const StatusProntuarioMinimoSchema = z.enum(['rascunho', 'finalizado']);

export const DispositivoInfoSchema = z
  .object({
    userAgent: z.string().max(500).optional(),
    plataforma: z.string().max(120).optional(),
  })
  .strict()
  .default({});

export const SolicitarUploadPresencaBodySchema = z.object({
  tipo: TipoPresencaSchema,
  mimeType: FotoMimeSchema,
  tamanhoBytes: z
    .number()
    .int()
    .positive()
    .max(5 * 1024 * 1024),
});

export const UploadPresencaTicketSchema = z.object({
  bucket: z.literal('checkins'),
  path: FotoPathSchema,
  token: z.string().min(20),
});

export const RegistrarPresencaBodySchema = z.object({
  fotoPath: FotoPathSchema,
  latitude: LatitudeSchema,
  longitude: LongitudeSchema,
  precisaoMetros: z.number().finite().nonnegative().max(5000).optional(),
  dispositivoInfo: DispositivoInfoSchema,
});

export const RegistrarCheckoutBodySchema = RegistrarPresencaBodySchema.extend({
  assinaturaPin: z.string().regex(/^\d{4,8}$/, 'Use um PIN numerico de 4 a 8 digitos'),
});

export const SolicitarPresencaExcepcionalBodySchema = RegistrarPresencaBodySchema.extend({
  motivo: z.string().trim().min(10).max(1000),
});

export const SolicitarCheckoutExcepcionalBodySchema = SolicitarPresencaExcepcionalBodySchema.extend(
  {
    assinaturaPin: z.string().regex(/^\d{4,8}$/, 'Use um PIN numerico de 4 a 8 digitos'),
  },
);

export const AtualizarProntuarioMinimoBodySchema = z.object({
  descricaoCuidado: z.string().trim().min(10).max(5000),
  intercorrencias: z.string().trim().max(4000).default(''),
  tarefasExecutadas: z.boolean(),
});

export const EventoPresencaSchema = z.object({
  id: z.string().uuid(),
  plantaoId: z.string().uuid(),
  profissionalId: z.string().uuid(),
  tipo: TipoEventoPresencaSchema,
  fotoPath: FotoPathSchema,
  latitude: LatitudeSchema,
  longitude: LongitudeSchema,
  distanciaMetros: z.number().nonnegative(),
  precisaoMetros: z.number().nonnegative().nullable(),
  registradoEm: DateTimeSchema,
  aprovadoPorFamiliaId: z.string().uuid().nullable(),
  motivoExcepcional: z.string().nullable(),
});

export const SolicitacaoPresencaExcepcionalSchema = z.object({
  id: z.string().uuid(),
  plantaoId: z.string().uuid(),
  profissionalId: z.string().uuid(),
  tipo: TipoPresencaSchema,
  motivo: z.string(),
  fotoPath: FotoPathSchema,
  latitude: LatitudeSchema,
  longitude: LongitudeSchema,
  distanciaMetros: z.number().nonnegative(),
  precisaoMetros: z.number().nonnegative().nullable(),
  status: StatusSolicitacaoPresencaSchema,
  solicitadoEm: DateTimeSchema,
  lembreteEm: DateTimeSchema,
  expiraEm: DateTimeSchema,
  lembreteEnviadoEm: DateTimeSchema.nullable(),
  respondidoEm: DateTimeSchema.nullable(),
  respondidoPor: z.string().uuid().nullable(),
});

export const ProntuarioMinimoSchema = z.object({
  id: z.string().uuid(),
  plantaoId: z.string().uuid(),
  pacienteId: z.string().uuid(),
  profissionalId: z.string().uuid(),
  status: StatusProntuarioMinimoSchema,
  descricaoCuidado: z.string(),
  intercorrencias: z.string(),
  tarefasExecutadas: z.boolean(),
  criadoEm: DateTimeSchema,
  atualizadoEm: DateTimeSchema,
  finalizadoEm: DateTimeSchema.nullable(),
});

export const SolicitacaoPresencaParamSchema = z.object({
  id: z.string().uuid(),
});

export type TipoPresenca = z.infer<typeof TipoPresencaSchema>;
export type TipoEventoPresenca = z.infer<typeof TipoEventoPresencaSchema>;
export type SolicitarUploadPresencaBody = z.infer<typeof SolicitarUploadPresencaBodySchema>;
export type UploadPresencaTicket = z.infer<typeof UploadPresencaTicketSchema>;
export type RegistrarPresencaBody = z.infer<typeof RegistrarPresencaBodySchema>;
export type RegistrarCheckoutBody = z.infer<typeof RegistrarCheckoutBodySchema>;
export type SolicitarPresencaExcepcionalBody = z.infer<
  typeof SolicitarPresencaExcepcionalBodySchema
>;
export type SolicitarCheckoutExcepcionalBody = z.infer<
  typeof SolicitarCheckoutExcepcionalBodySchema
>;
export type AtualizarProntuarioMinimoBody = z.infer<typeof AtualizarProntuarioMinimoBodySchema>;
export type AtualizarProntuarioMinimoInput = z.input<typeof AtualizarProntuarioMinimoBodySchema>;
export type EventoPresenca = z.infer<typeof EventoPresencaSchema>;
export type SolicitacaoPresencaExcepcional = z.infer<typeof SolicitacaoPresencaExcepcionalSchema>;
export type ProntuarioMinimo = z.infer<typeof ProntuarioMinimoSchema>;
