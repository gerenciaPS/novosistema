import { z } from 'zod';

export const SeloPresencaSchema = z.enum(['bronze', 'prata', 'ouro']);

export const CriarAvaliacaoBodySchema = z.object({
  nota: z
    .number()
    .min(0)
    .max(5)
    .refine((value) => Number.isInteger(value * 10), {
      message: 'A nota deve ter no maximo uma casa decimal.',
    }),
  comentarioPublico: z.string().trim().max(1000).optional(),
  comentarioPrivado: z.string().trim().max(2000).optional(),
});

export const AvaliacaoPlantaoParamSchema = z.object({ id: z.string().uuid() });
export const AvaliacaoIdParamSchema = z.object({ id: z.string().uuid() });
export const AvaliacaoProfissionalParamSchema = z.object({ profissionalId: z.string().uuid() });
export const ResponderAvaliacaoBodySchema = z.object({
  resposta: z.string().trim().min(2).max(1000),
});

export const AvaliacaoPublicaSchema = z.object({
  id: z.string().uuid(),
  nota: z.number().min(0).max(5),
  comentarioPublico: z.string().min(1).max(1000),
  respostaProfissional: z.string().min(2).max(1000).nullable(),
  respondidaEm: z.string().datetime({ offset: true }).nullable(),
  criadoEm: z.string().datetime({ offset: true }),
});

export const AvaliacaoRecebidaSchema = z.object({
  id: z.string().uuid(),
  plantaoId: z.string().uuid(),
  tipo: z.enum(['familia_para_profissional', 'profissional_para_familia']),
  nota: z.number().min(0).max(5),
  comentarioPublico: z.string().max(1000).nullable(),
  comentarioPrivado: z.string().max(2000).nullable(),
  respostaProfissional: z.string().min(2).max(1000).nullable(),
  respondidaEm: z.string().datetime({ offset: true }).nullable(),
  criadoEm: z.string().datetime({ offset: true }),
});

export const ReputacaoProfissionalSchema = z.object({
  profissionalId: z.string().uuid(),
  score: z.number().min(0).max(5),
  selo: SeloPresencaSchema.nullable(),
  mediaNotas: z.number().min(0).max(5),
  totalAvaliacoes: z.number().int().nonnegative(),
  totalPlantoes: z.number().int().nonnegative(),
  taxaConclusao: z.number().min(0).max(1),
  tempoMedioRespostaMin: z.number().int().nonnegative().nullable(),
  consistencia: z.number().min(0).max(5),
  totalCancelamentos: z.number().int().nonnegative(),
  atualizadoEm: z.string().datetime({ offset: true }).nullable(),
});

export type CriarAvaliacaoBody = z.infer<typeof CriarAvaliacaoBodySchema>;
export type ResponderAvaliacaoBody = z.infer<typeof ResponderAvaliacaoBodySchema>;
export type AvaliacaoPublica = z.infer<typeof AvaliacaoPublicaSchema>;
export type AvaliacaoRecebida = z.infer<typeof AvaliacaoRecebidaSchema>;
export type ReputacaoProfissional = z.infer<typeof ReputacaoProfissionalSchema>;
export type SeloPresenca = z.infer<typeof SeloPresencaSchema>;
