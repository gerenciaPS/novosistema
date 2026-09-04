import { z } from 'zod';

import {
  MetodoPagamentoSchema,
  StatusEstornoSchema,
  StatusPagamentoSchema,
  PoliticaTaxaPlataformaSchema,
  SeloTaxaPlataformaSchema,
  StatusRepasseSchema,
} from './pagamento';

export const MesFinanceiroSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Informe o mes no formato AAAA-MM.');

export const FinanceiroQuerySchema = z.object({
  mes: MesFinanceiroSchema.optional(),
});

export const ExtratoFinanceiroItemSchema = z.object({
  pagamentoId: z.string().uuid(),
  plantaoId: z.string().uuid(),
  inicio: z.string().datetime({ offset: true }),
  metodo: MetodoPagamentoSchema,
  statusPagamento: StatusPagamentoSchema,
  statusPlantao: z.string().min(1).max(30),
  valorBruto: z.number().nonnegative(),
  taxaPlataforma: z.number().nonnegative(),
  taxaSelo: SeloTaxaPlataformaSchema,
  taxaPercentual: z.number().min(0).max(1),
  taxaPolitica: PoliticaTaxaPlataformaSchema,
  valorLiquido: z.number().nonnegative(),
  repasseStatus: StatusRepasseSchema,
  estornoStatus: StatusEstornoSchema,
  pagoEm: z.string().datetime({ offset: true }).nullable(),
  transferidoEm: z.string().datetime({ offset: true }).nullable(),
});

export const ResumoFinanceiroFamiliaSchema = z.object({
  mes: MesFinanceiroSchema,
  totalPago: z.number().nonnegative(),
  totalEstornado: z.number().nonnegative(),
  totalPendente: z.number().nonnegative(),
  quantidadePagos: z.number().int().nonnegative(),
  quantidadeEstornos: z.number().int().nonnegative(),
  quantidadePendentes: z.number().int().nonnegative(),
});

export const ResumoFinanceiroProfissionalSchema = z.object({
  mes: MesFinanceiroSchema,
  totalBruto: z.number().nonnegative(),
  totalTaxa: z.number().nonnegative(),
  totalLiquido: z.number().nonnegative(),
  totalTransferido: z.number().nonnegative(),
  totalAReceber: z.number().nonnegative(),
  quantidadePagos: z.number().int().nonnegative(),
  quantidadeTransferidos: z.number().int().nonnegative(),
});

export const ProjecaoSemanalItemSchema = z.object({
  plantaoId: z.string().uuid(),
  inicio: z.string().datetime({ offset: true }),
  valorLiquido: z.number().nonnegative(),
  status: z.enum(['agendado', 'em_andamento']),
});

export const ProjecaoSemanalSchema = z.object({
  inicio: z.string().datetime({ offset: true }),
  fim: z.string().datetime({ offset: true }),
  quantidade: z.number().int().nonnegative(),
  totalLiquido: z.number().nonnegative(),
  plantoes: z.array(ProjecaoSemanalItemSchema),
});

export type MesFinanceiro = z.infer<typeof MesFinanceiroSchema>;
export type ExtratoFinanceiroItem = z.infer<typeof ExtratoFinanceiroItemSchema>;
export type ResumoFinanceiroFamilia = z.infer<typeof ResumoFinanceiroFamiliaSchema>;
export type ResumoFinanceiroProfissional = z.infer<typeof ResumoFinanceiroProfissionalSchema>;
export type ProjecaoSemanalItem = z.infer<typeof ProjecaoSemanalItemSchema>;
export type ProjecaoSemanal = z.infer<typeof ProjecaoSemanalSchema>;
