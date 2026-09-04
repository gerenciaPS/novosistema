import { z } from 'zod';

export const CategoriaMaterialSchema = z.enum([
  'fralda',
  'luva',
  'gaze',
  'medicamento',
  'sonda',
  'equipamento',
  'outro',
]);
export const UnidadeMaterialSchema = z.enum([
  'unidade',
  'caixa',
  'pacote',
  'par',
  'ml',
  'litro',
  'comprimido',
  'rolo',
]);
export const TipoAlertaMaterialSchema = z.enum([
  'estoque_baixo',
  'estoque_critico',
  'validade_proxima',
]);

const DataSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const data = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === value;
  }, 'Informe uma data valida.');
const CriarMaterialBaseSchema = z.object({
  nome: z.string().trim().min(2).max(200),
  categoria: CategoriaMaterialSchema,
  quantidade: z.coerce.number().positive().max(1_000_000),
  unidade: UnidadeMaterialSchema,
  precoUnitario: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.coerce.number().nonnegative().max(1_000_000).optional(),
  ),
  dataCompra: DataSchema,
  validade: z.preprocess((value) => (value === '' ? undefined : value), DataSchema.optional()),
  recompraIntervaloDias: z.preprocess(
    (value) => (value === '' ? null : value),
    z.coerce.number().int().min(1).max(365).nullable().optional(),
  ),
  proximaRecompraEm: z.preprocess(
    (value) => (value === '' ? null : value),
    DataSchema.nullable().optional(),
  ),
  observacoes: z.string().trim().max(2000).default(''),
});

export const CriarMaterialBodySchema = CriarMaterialBaseSchema.superRefine((value, ctx) => {
  if (value.validade && value.validade < value.dataCompra) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'A validade nao pode ser anterior a compra.',
      path: ['validade'],
    });
  }
  const possuiIntervalo =
    value.recompraIntervaloDias !== null && value.recompraIntervaloDias !== undefined;
  const possuiData = value.proximaRecompraEm !== null && value.proximaRecompraEm !== undefined;
  if (possuiIntervalo !== possuiData) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Informe o intervalo e a proxima data da recompra.',
      path: possuiIntervalo ? ['proximaRecompraEm'] : ['recompraIntervaloDias'],
    });
  }
});

export const AtualizarMaterialBodySchema = CriarMaterialBaseSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  'Informe ao menos um campo.',
);
export const ConsumirMaterialBodySchema = z.object({
  plantaoId: z.string().uuid(),
  quantidade: z.coerce.number().positive().max(1_000_000),
});
export const MaterialIdParamSchema = z.object({ id: z.string().uuid() });
export const MaterialPacienteParamSchema = z.object({ id: z.string().uuid() });

export const FotoMaterialMimeSchema = z.enum(['image/jpeg', 'image/png', 'image/webp']);
export const SolicitarFotoMaterialBodySchema = z.object({
  mimeType: FotoMaterialMimeSchema,
  tamanhoBytes: z
    .number()
    .int()
    .positive()
    .max(5 * 1024 * 1024),
});
export const ConfirmarFotoMaterialBodySchema = SolicitarFotoMaterialBodySchema.extend({
  path: z.string().min(10).max(500),
});
export const FotoMaterialUploadTicketSchema = z.object({
  bucket: z.literal('fotos-materiais'),
  path: z.string().min(10).max(500),
  token: z.string().min(1),
});

export const MaterialSchema = z.object({
  id: z.string().uuid(),
  pacienteId: z.string().uuid(),
  nome: z.string(),
  categoria: CategoriaMaterialSchema,
  quantidade: z.number().positive(),
  unidade: UnidadeMaterialSchema,
  precoUnitario: z.number().nonnegative().nullable(),
  dataCompra: DataSchema,
  validade: DataSchema.nullable(),
  observacoes: z.string(),
  fotoUrl: z.string().nullable(),
  recompraIntervaloDias: z.number().int().min(1).max(365).nullable(),
  proximaRecompraEm: DataSchema.nullable(),
  quantidadeConsumida: z.number().nonnegative(),
  quantidadeRestante: z.number().nonnegative(),
  consumoMedioDiario: z.number().nonnegative(),
  diasRestantes: z.number().nonnegative().nullable(),
  alertas: z.array(TipoAlertaMaterialSchema),
  criadoEm: z.string().datetime({ offset: true }),
  atualizadoEm: z.string().datetime({ offset: true }),
});

export const AlertaMaterialSchema = z.object({
  materialId: z.string().uuid(),
  materialNome: z.string(),
  unidade: UnidadeMaterialSchema,
  tipo: TipoAlertaMaterialSchema,
  quantidadeRestante: z.number().nonnegative(),
  diasRestantes: z.number().nonnegative().nullable(),
  validade: DataSchema.nullable(),
});

export const RelatorioMateriaisSchema = z.object({
  mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  total: z.number().nonnegative(),
  porCategoria: z.array(
    z.object({ categoria: CategoriaMaterialSchema, total: z.number().nonnegative() }),
  ),
});

export type CriarMaterialBody = z.output<typeof CriarMaterialBodySchema>;
export type AtualizarMaterialBody = z.output<typeof AtualizarMaterialBodySchema>;
export type ConsumirMaterialBody = z.output<typeof ConsumirMaterialBodySchema>;
export type Material = z.infer<typeof MaterialSchema>;
export type AlertaMaterial = z.infer<typeof AlertaMaterialSchema>;
export type RelatorioMateriais = z.infer<typeof RelatorioMateriaisSchema>;
export type TipoAlertaMaterial = z.infer<typeof TipoAlertaMaterialSchema>;
export type SolicitarFotoMaterialBody = z.infer<typeof SolicitarFotoMaterialBodySchema>;
export type ConfirmarFotoMaterialBody = z.infer<typeof ConfirmarFotoMaterialBodySchema>;
export type FotoMaterialUploadTicket = z.infer<typeof FotoMaterialUploadTicketSchema>;
