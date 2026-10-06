import { z } from 'zod';

import { STATUS_PLANTAO } from '../constants/business';
import { PoliticaTaxaPlataformaSchema, SeloTaxaPlataformaSchema } from './pagamento';

export const StatusPlantaoSchema = z.enum([
  STATUS_PLANTAO.VAGO,
  STATUS_PLANTAO.CONVITE_ENVIADO,
  STATUS_PLANTAO.INTERESSE_MANIFESTADO,
  STATUS_PLANTAO.EM_NEGOCIACAO,
  STATUS_PLANTAO.AGENDADO,
  STATUS_PLANTAO.EM_ANDAMENTO,
  STATUS_PLANTAO.FINALIZADO,
  STATUS_PLANTAO.CANCELADO,
  STATUS_PLANTAO.RECUSADO,
  STATUS_PLANTAO.EXPIRADO,
  STATUS_PLANTAO.SEM_ACORDO,
]);

export const TipoSolicitacaoPlantaoSchema = z.enum(['convite_direto', 'demanda_aberta']);
export const ModoEscalaSchema = z.enum(['inteligente', 'livre', 'rapida', 'customizada']);
export const StatusConvitePlantaoSchema = z.enum([
  'enviado',
  'visualizado',
  'aceito',
  'recusado',
  'expirado',
]);
export const StatusInteressePlantaoSchema = z.enum([
  'manifestado',
  'selecionado',
  'nao_selecionado',
  'cancelado',
]);
export const ProponenteNegociacaoPlantaoSchema = z.enum(['familia', 'profissional']);
export const StatusNegociacaoPlantaoSchema = z.enum([
  'proposta',
  'aceita',
  'recusada',
  'contraproposta',
  'sem_acordo',
]);
export const StatusReagendamentoPlantaoSchema = z.enum([
  'pendente',
  'aceita',
  'recusada',
  'expirada',
]);
export const StatusSeriePlantaoSchema = z.enum(['pendente', 'ativa', 'recusada', 'expirada']);
export const TipoNotificacaoPlantaoSchema = z.enum([
  'convite_enviado',
  'interesse_manifestado',
  'familia_selecionou',
  'convite_aceito',
  'convite_recusado',
]);

const DateTimeSchema = z.string().datetime({ offset: true });
const MoneySchema = z.coerce.number().positive().max(1000000);

export const PlantaoSchema = z.object({
  id: z.string().uuid(),
  familiaId: z.string().uuid(),
  pacienteId: z.string().uuid(),
  profissionalId: z.string().uuid().nullable(),
  tipoSolicitacao: TipoSolicitacaoPlantaoSchema,
  modoEscala: ModoEscalaSchema,
  status: StatusPlantaoSchema,
  inicio: DateTimeSchema,
  fim: DateTimeSchema,
  duracaoHoras: z.number().positive().max(24),
  valorBruto: z.number().nonnegative(),
  taxaPlataforma: z.number().nonnegative(),
  taxaSelo: SeloTaxaPlataformaSchema,
  taxaPercentual: z.number().min(0).max(1),
  taxaPolitica: PoliticaTaxaPlataformaSchema,
  valorLiquido: z.number().nonnegative(),
  alertaTrabalhista: z.boolean(),
  aceiteRiscoId: z.string().uuid().nullable(),
  pacienteNome: z.string().nullable().optional(),
  profissionalNome: z.string().nullable().optional(),
  criadoEm: z.string().datetime({ offset: true }),
  atualizadoEm: z.string().datetime({ offset: true }),
  serieId: z.string().uuid().nullable().optional(),
  numeroOcorrencia: z.number().int().min(1).max(12).nullable().optional(),
  espacoEscalaId: z.string().uuid().nullable().optional(),
  interesseUsuarioStatus: StatusInteressePlantaoSchema.nullable().optional(),
});

export const CriarPlantaoBodySchema = z
  .object({
    pacienteId: z.string().uuid(),
    espacoEscalaId: z.string().uuid().optional(),
    profissionalId: z.string().uuid().optional(),
    tipoSolicitacao: TipoSolicitacaoPlantaoSchema,
    modoEscala: ModoEscalaSchema.default('livre'),
    inicio: DateTimeSchema,
    fim: DateTimeSchema,
    valorBruto: MoneySchema,
    aceitarRiscoTrabalhista: z.boolean().default(false),
  })
  .superRefine((value, context) => {
    const inicio = new Date(value.inicio);
    const fim = new Date(value.fim);
    const duracaoHoras = (fim.getTime() - inicio.getTime()) / 3_600_000;
    if (value.tipoSolicitacao === 'convite_direto' && !value.profissionalId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Informe o profissional para convite direto',
        path: ['profissionalId'],
      });
    }
    if (duracaoHoras <= 0 || duracaoHoras > 24) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'O plantao deve durar mais de 0h e no maximo 24h',
        path: ['fim'],
      });
    }
  });

export const ManifestarInteressePlantaoBodySchema = z.object({
  mensagem: z.string().trim().max(1000).default(''),
});

export const DesistirPlantaoBodySchema = z.object({
  motivo: z
    .string()
    .trim()
    .min(10, 'Explique o motivo da desistência com pelo menos 10 caracteres')
    .max(1000),
});

export const NegociarPlantaoBodySchema = z.object({
  valorProposto: MoneySchema,
  observacoes: z.string().trim().max(1000).default(''),
});

export const ReagendarPlantaoBodySchema = z
  .object({
    inicioProposto: DateTimeSchema,
    fimProposto: DateTimeSchema,
  })
  .superRefine((value, context) => {
    const duracaoHoras =
      (new Date(value.fimProposto).getTime() - new Date(value.inicioProposto).getTime()) /
      3_600_000;
    if (duracaoHoras <= 0 || duracaoHoras > 24) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'O periodo proposto deve durar mais de 0h e no maximo 24h',
        path: ['fimProposto'],
      });
    }
  });

export const SolicitarRecorrenciaPlantaoBodySchema = z.object({
  intervaloDias: z.coerce
    .number()
    .int()
    .refine((value) => [7, 14, 28].includes(value), {
      message: 'Escolha recorrencia a cada 7, 14 ou 28 dias',
    }),
  totalOcorrencias: z.coerce.number().int().min(2).max(12),
});

export const PlantaoIdParamSchema = z.object({ id: z.string().uuid() });
export const NegociacaoPlantaoParamSchema = z.object({
  id: z.string().uuid(),
  negociacaoId: z.string().uuid(),
});
export const ReagendamentoPlantaoParamSchema = z.object({
  id: z.string().uuid(),
  solicitacaoId: z.string().uuid(),
});
export const SeriePlantaoParamSchema = z.object({
  id: z.string().uuid(),
  serieId: z.string().uuid(),
});
export const ProfissionalPlantaoParamSchema = z.object({
  id: z.string().uuid(),
  profissionalId: z.string().uuid(),
});

export const InteressePlantaoSchema = z.object({
  id: z.string().uuid(),
  plantaoId: z.string().uuid(),
  profissionalId: z.string().uuid(),
  profissionalNome: z.string().nullable(),
  status: StatusInteressePlantaoSchema,
  mensagem: z.string(),
  manifestadoEm: z.string().datetime({ offset: true }),
  respondidoEm: z.string().datetime({ offset: true }).nullable(),
});

export const NegociacaoPlantaoSchema = z.object({
  id: z.string().uuid(),
  plantaoId: z.string().uuid(),
  rodada: z.number().int().min(1).max(3),
  proponente: ProponenteNegociacaoPlantaoSchema,
  valorProposto: z.number().positive(),
  observacoes: z.string(),
  status: StatusNegociacaoPlantaoSchema,
  criadoEm: z.string().datetime({ offset: true }),
});

export const ReagendamentoPlantaoSchema = z.object({
  id: z.string().uuid(),
  plantaoId: z.string().uuid(),
  solicitadoPor: z.string().uuid(),
  inicioProposto: DateTimeSchema,
  fimProposto: DateTimeSchema,
  status: StatusReagendamentoPlantaoSchema,
  respondidoPor: z.string().uuid().nullable(),
  criadoEm: DateTimeSchema,
  respondidoEm: DateTimeSchema.nullable(),
});

export const OcorrenciaSeriePlantaoSchema = z.object({
  plantaoId: z.string().uuid(),
  numero: z.number().int().min(1).max(12),
  inicio: DateTimeSchema,
  fim: DateTimeSchema,
  status: StatusPlantaoSchema,
});

export const SeriePlantaoSchema = z.object({
  id: z.string().uuid(),
  plantaoBaseId: z.string().uuid(),
  familiaId: z.string().uuid(),
  profissionalId: z.string().uuid(),
  intervaloDias: z.union([z.literal(7), z.literal(14), z.literal(28)]),
  totalOcorrencias: z.number().int().min(2).max(12),
  status: StatusSeriePlantaoSchema,
  solicitadoPor: z.string().uuid(),
  respondidoPor: z.string().uuid().nullable(),
  criadoEm: DateTimeSchema,
  respondidoEm: DateTimeSchema.nullable(),
  ocorrencias: z.array(OcorrenciaSeriePlantaoSchema),
});

export const NotificacaoPlantaoSchema = z.object({
  id: z.string().uuid(),
  usuarioId: z.string().uuid(),
  plantaoId: z.string().uuid().nullable(),
  tipo: TipoNotificacaoPlantaoSchema,
  titulo: z.string(),
  mensagem: z.string(),
  canal: z.literal('plataforma'),
  lidaEm: z.string().datetime({ offset: true }).nullable(),
  criadoEm: z.string().datetime({ offset: true }),
});

export type Plantao = z.infer<typeof PlantaoSchema>;
export type CriarPlantaoBody = z.output<typeof CriarPlantaoBodySchema>;
export type ManifestarInteressePlantaoBody = z.output<typeof ManifestarInteressePlantaoBodySchema>;
export type DesistirPlantaoBody = z.output<typeof DesistirPlantaoBodySchema>;
export type NegociarPlantaoBody = z.output<typeof NegociarPlantaoBodySchema>;
export type ReagendarPlantaoBody = z.output<typeof ReagendarPlantaoBodySchema>;
export type SolicitarRecorrenciaPlantaoBody = z.output<
  typeof SolicitarRecorrenciaPlantaoBodySchema
>;
export type InteressePlantao = z.infer<typeof InteressePlantaoSchema>;
export type NegociacaoPlantao = z.infer<typeof NegociacaoPlantaoSchema>;
export type ReagendamentoPlantao = z.infer<typeof ReagendamentoPlantaoSchema>;
export type SeriePlantao = z.infer<typeof SeriePlantaoSchema>;
export type NotificacaoPlantao = z.infer<typeof NotificacaoPlantaoSchema>;
export type StatusPlantaoDto = z.infer<typeof StatusPlantaoSchema>;
export type TipoSolicitacaoPlantao = z.infer<typeof TipoSolicitacaoPlantaoSchema>;
export type ModoEscala = z.infer<typeof ModoEscalaSchema>;
export type TipoNotificacaoPlantao = z.infer<typeof TipoNotificacaoPlantaoSchema>;
