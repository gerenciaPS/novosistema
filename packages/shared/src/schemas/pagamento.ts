import { z } from 'zod';

export const MetodoPagamentoSchema = z.enum(['PIX', 'BOLETO', 'CREDIT_CARD']);
export const SeloTaxaPlataformaSchema = z.enum(['sem_selo', 'bronze', 'prata', 'ouro']);
export const PoliticaTaxaPlataformaSchema = z.enum(['fixa_mvp', 'selo_versionada']);
export const StatusPagamentoSchema = z.enum([
  'PENDING',
  'RECEIVED',
  'CONFIRMED',
  'OVERDUE',
  'REFUNDED',
  'CHARGEBACK',
  'CANCELLED',
]);
export const StatusRepasseSchema = z.enum([
  'pendente',
  'processando',
  'concluido',
  'falhou',
  'bloqueado',
]);
export const StatusEstornoSchema = z.enum([
  'nenhum',
  'solicitado',
  'processando',
  'concluido',
  'analise_manual',
  'falhou',
]);
export const StatusConfirmacaoCheckinSchema = z.enum([
  'aguardando_checkin',
  'pagamento_pendente',
  'confirmado',
]);

export const PagamentoSchema = z.object({
  id: z.string().uuid(),
  plantaoId: z.string().uuid(),
  metodo: MetodoPagamentoSchema,
  valorBruto: z.number().positive(),
  taxaPlataforma: z.number().nonnegative(),
  taxaSelo: SeloTaxaPlataformaSchema,
  taxaPercentual: z.number().min(0).max(1),
  taxaPolitica: PoliticaTaxaPlataformaSchema,
  valorLiquido: z.number().positive(),
  status: StatusPagamentoSchema,
  repasseStatus: StatusRepasseSchema,
  estornoStatus: StatusEstornoSchema,
  confirmacaoCheckinStatus: StatusConfirmacaoCheckinSchema,
  confirmadoCheckinEm: z.string().datetime({ offset: true }).nullable(),
  invoiceUrl: z.string().url().nullable(),
  pixQrCode: z.string().nullable(),
  pixCopiaCola: z.string().nullable(),
  boletoUrl: z.string().url().nullable(),
  contestacaoAte: z.string().datetime({ offset: true }).nullable(),
  pagoEm: z.string().datetime({ offset: true }).nullable(),
  transferidoEm: z.string().datetime({ offset: true }).nullable(),
  estornadoEm: z.string().datetime({ offset: true }).nullable(),
  criadoEm: z.string().datetime({ offset: true }),
  atualizadoEm: z.string().datetime({ offset: true }),
});

export const CriarCobrancaBodySchema = z.object({
  plantaoId: z.string().uuid(),
  metodo: MetodoPagamentoSchema,
});

export const PagamentoIdParamSchema = z.object({ id: z.string().uuid() });
export const PagamentoPlantaoParamSchema = z.object({ plantaoId: z.string().uuid() });

export const AsaasWebhookSchema = z
  .object({
    id: z.string().min(1).max(100),
    event: z.string().min(1).max(80),
    payment: z
      .object({
        id: z.string().min(1).max(100),
        externalReference: z.string().max(100).nullish(),
        status: z.string().max(40).optional(),
        value: z.number().nonnegative().optional(),
      })
      .passthrough()
      .optional(),
    transfer: z
      .object({
        id: z.string().min(1).max(100),
        externalReference: z.string().max(100).nullish(),
        status: z.string().max(40).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export type MetodoPagamento = z.infer<typeof MetodoPagamentoSchema>;
export type SeloTaxaPlataforma = z.infer<typeof SeloTaxaPlataformaSchema>;
export type PoliticaTaxaPlataforma = z.infer<typeof PoliticaTaxaPlataformaSchema>;
export type StatusPagamento = z.infer<typeof StatusPagamentoSchema>;
export type Pagamento = z.infer<typeof PagamentoSchema>;
export type CriarCobrancaBody = z.infer<typeof CriarCobrancaBodySchema>;
export type AsaasWebhook = z.infer<typeof AsaasWebhookSchema>;
