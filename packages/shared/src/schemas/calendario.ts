import { z } from 'zod';

import { StatusPlantaoSchema, ModoEscalaSchema, TipoSolicitacaoPlantaoSchema } from './plantao';

const DateTimeSchema = z.string().datetime({ offset: true });
const DateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe uma data valida.');
const TimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Informe um horario valido.');

export const VisaoCalendarioSchema = z.enum(['mes', 'semana', 'dia', 'agenda']);
export const CalendarioQuerySchema = z
  .object({
    inicio: DateTimeSchema,
    fim: DateTimeSchema,
    visao: VisaoCalendarioSchema.default('mes'),
  })
  .superRefine((value, context) => {
    const inicio = new Date(value.inicio).getTime();
    const fim = new Date(value.fim).getTime();
    const intervaloDias = (fim - inicio) / 86_400_000;
    if (fim <= inicio) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'O fim do calendario deve ser posterior ao inicio.',
        path: ['fim'],
      });
    }
    if (intervaloDias > 370) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Consulte no maximo 370 dias por vez.',
        path: ['fim'],
      });
    }
  });

export const StatusVisualCalendarioSchema = z.enum([
  'vago',
  'convite_enviado',
  'aguardando_resposta',
  'profissional_selecionado',
  'confirmado',
  'em_andamento',
  'finalizado',
  'cancelado',
  'expirado',
  'sem_acordo',
]);

export const StatusFinanceiroCalendarioSchema = z.enum([
  'nao_gerado',
  'pendente',
  'pago',
  'estornado',
  'cancelado',
]);

export const OrigemProfissionalCalendarioSchema = z.enum(['plataforma', 'rede_propria']);
export const CategoriaProfissionalCalendarioSchema = z.enum([
  'cuidador',
  'tecnico',
  'enfermeiro',
  'assistente',
]);

export const TipoEscalaAssistenciaSchema = z.enum([
  'doze_trinta_seis_diurna_um',
  'doze_trinta_seis_diurna_dois',
  'doze_trinta_seis_noturna_um',
  'doze_trinta_seis_noturna_dois',
  'vinte_quatro_horas',
  'oito_horas_dias_uteis',
  'customizada',
]);

export const TipoTurnoEscalaSchema = z.enum([
  'diurno_12h',
  'noturno_12h',
  'oito_horas',
  'customizado',
  'avulso',
]);

export const StatusEspacoEscalaSchema = z.enum([
  'vago',
  'aguardando_confirmacao',
  'confirmado',
  'em_andamento',
  'familiar',
  'desativado',
  'folga_escala',
  'finalizado',
]);

export const CriarEscalaAssistenciaBodySchema = z
  .object({
    nome: z.string().trim().min(2).max(100).optional(),
    tipo: TipoEscalaAssistenciaSchema,
    dataInicio: DateSchema,
    dataFim: DateSchema.optional(),
    horarioDiurnoInicio: TimeSchema.default('07:00'),
    horarioDiurnoFim: TimeSchema.default('19:00'),
    horarioNoturnoInicio: TimeSchema.default('19:00'),
    horarioNoturnoFim: TimeSchema.default('07:00'),
    horarioInicio: TimeSchema.default('08:00'),
    horarioFim: TimeSchema.default('16:00'),
    valorEstimado: z.coerce.number().min(0).max(1000000).default(0),
    diasSemana: z.array(z.number().int().min(0).max(6)).max(7).default([]),
    intervaloSemanas: z.number().int().min(1).max(4).default(1),
    escalasSubstituir: z.array(z.string().uuid()).max(20).default([]),
    combinarComEscalaId: z.string().uuid().optional(),
  })
  .superRefine((value, context) => {
    if (value.dataFim && value.dataFim < value.dataInicio) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dataFim'],
        message: 'A data final deve ser igual ou posterior a inicial.',
      });
    }
    if (value.tipo === 'customizada' && value.diasSemana.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['diasSemana'],
        message: 'Escolha pelo menos um dia da semana.',
      });
    }
  });

export const EscalarFamiliarBodySchema = z.object({
  nome: z.string().trim().min(2).max(120),
  vinculo: z.string().trim().min(2).max(80),
  telefone: z.string().trim().min(8).max(20),
  observacao: z.string().trim().max(1000).default(''),
});

export const DesativarEspacoBodySchema = z.object({
  motivo: z.string().trim().min(3).max(500),
});

export const AtualizarObservacaoEspacoBodySchema = z.object({
  observacao: z.string().trim().max(1000),
});

export const AtualizarHorarioEspacoBodySchema = z
  .object({
    inicio: DateTimeSchema,
    fim: DateTimeSchema,
  })
  .superRefine((value, context) => {
    const duracao = (new Date(value.fim).getTime() - new Date(value.inicio).getTime()) / 3_600_000;
    if (duracao <= 0 || duracao > 24) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fim'],
        message: 'O plantão deve durar mais de 0h e no máximo 24h.',
      });
    }
  });

export const AtivarEscalaAssistenciaBodySchema = z.object({
  dataInicio: DateSchema,
});

export const PreferenciaValoresCalendarioSchema = z.object({
  exibirValores: z.enum(['sempre', 'sob_demanda']),
});

export const EspacoEscalaIdParamSchema = z.object({ espacoId: z.string().uuid() });
export const EscalaAssistenciaIdParamSchema = z.object({ escalaId: z.string().uuid() });

export const EscalaAssistenciaSchema = z.object({
  id: z.string().uuid(),
  pacienteId: z.string().uuid(),
  nome: z.string().min(1),
  tipo: TipoEscalaAssistenciaSchema,
  dataInicio: DateSchema,
  dataFim: DateSchema.nullable(),
  status: z.enum(['ativa', 'encerrada']),
  configuracao: z.record(z.unknown()),
  quantidadeEspacos: z.number().int().nonnegative(),
});

export const FamiliarEscaladoSchema = z.object({
  nome: z.string().min(1),
  vinculo: z.string().min(1),
  telefone: z.string().min(1),
});

export const ProfissionalCalendarioSchema = z.object({
  id: z.string().uuid(),
  nome: z.string().min(1),
  categoria: CategoriaProfissionalCalendarioSchema,
  favorito: z.boolean(),
  jaAtendeu: z.boolean(),
  origem: OrigemProfissionalCalendarioSchema,
});

export const FinanceiroPlantaoCalendarioSchema = z.object({
  status: StatusFinanceiroCalendarioSchema,
  valor: z.number().nonnegative(),
});

export const PlantaoCalendarioSchema = z.object({
  id: z.string().uuid(),
  pacienteId: z.string().uuid(),
  inicio: DateTimeSchema,
  fim: DateTimeSchema,
  duracaoHoras: z.number().positive().max(24),
  valorBruto: z.number().nonnegative(),
  tipoSolicitacao: TipoSolicitacaoPlantaoSchema,
  modoEscala: ModoEscalaSchema,
  status: StatusPlantaoSchema,
  statusVisual: StatusVisualCalendarioSchema,
  pendencia: z.string().nullable(),
  profissional: ProfissionalCalendarioSchema.nullable(),
  financeiro: FinanceiroPlantaoCalendarioSchema,
});

export const EspacoEscalaCalendarioSchema = z.object({
  id: z.string().uuid(),
  escalaId: z.string().uuid().nullable(),
  pacienteId: z.string().uuid(),
  inicio: DateTimeSchema,
  fim: DateTimeSchema,
  duracaoHoras: z.number().positive().max(24),
  tipoTurno: TipoTurnoEscalaSchema,
  status: StatusEspacoEscalaSchema,
  plantaoId: z.string().uuid().nullable(),
  plantaoIds: z.array(z.string().uuid()).optional(),
  profissional: ProfissionalCalendarioSchema.nullable(),
  profissionais: z.array(ProfissionalCalendarioSchema).optional(),
  familiar: FamiliarEscaladoSchema.nullable(),
  familiares: z.array(FamiliarEscaladoSchema).optional(),
  observacao: z.string(),
  motivoDesativacao: z.string().nullable(),
  pendencia: z.string().nullable(),
  coberturaPendente: z.boolean(),
  motivoPendencia: z.string().nullable(),
  valorPrevisto: z.number().nonnegative(),
  financeiro: FinanceiroPlantaoCalendarioSchema,
});

export const ProfissionalImpactadoEscalaSchema = z.object({
  id: z.string().uuid(),
  nome: z.string().min(1),
  quantidadePlantoes: z.number().int().positive(),
});

export const EscalaImpactadaSchema = z.object({
  id: z.string().uuid(),
  nome: z.string().min(1),
  tipo: TipoEscalaAssistenciaSchema,
  quantidadeEspacos: z.number().int().nonnegative(),
  quantidadePlantoes: z.number().int().nonnegative(),
  plantaoIds: z.array(z.string().uuid()),
  profissionais: z.array(ProfissionalImpactadoEscalaSchema),
});

export const PreviaEscalaAssistenciaSchema = z.object({
  acao: z.enum(['criar', 'substituir_por_24h', 'combinar_12x36', 'bloqueada']),
  quantidadeEspacos: z.number().int().positive(),
  quantidadeAtivos: z.number().int().nonnegative(),
  quantidadeFolgas: z.number().int().nonnegative(),
  totalHoras: z.number().nonnegative(),
  valorPrevisto: z.number().nonnegative(),
  escalasImpactadas: z.array(EscalaImpactadaSchema),
  quantidadePlantoesImpactados: z.number().int().nonnegative(),
  podeConfirmar: z.boolean(),
  mensagem: z.string().nullable(),
  escalaComplementarId: z.string().uuid().nullable(),
});

export const ResumoProfissionalCalendarioSchema = z.object({
  profissionalId: z.string().uuid(),
  nome: z.string().min(1),
  quantidadePlantoes: z.number().int().nonnegative(),
  totalHoras: z.number().nonnegative(),
  valorPrevisto: z.number().nonnegative(),
});

export const ResumoCalendarioSchema = z.object({
  quantidadeEspacos: z.number().int().nonnegative(),
  quantidadePlantoes: z.number().int().nonnegative(),
  quantidadeVagos: z.number().int().nonnegative(),
  quantidadeConfirmados: z.number().int().nonnegative(),
  quantidadeFamiliares: z.number().int().nonnegative(),
  quantidadeDesativados: z.number().int().nonnegative(),
  quantidadeFolgas: z.number().int().nonnegative(),
  totalHoras: z.number().nonnegative(),
  horasConfirmadas: z.number().nonnegative(),
  valorPrevisto: z.number().nonnegative(),
  valorPago: z.number().nonnegative(),
  valorPendente: z.number().nonnegative(),
  valorEstornado: z.number().nonnegative(),
  porProfissional: z.array(ResumoProfissionalCalendarioSchema),
});

export const CalendarioAssistenciaSchema = z.object({
  paciente: z.object({
    id: z.string().uuid(),
    nome: z.string().min(1),
  }),
  inicio: DateTimeSchema,
  fim: DateTimeSchema,
  fusoHorario: z.string().min(1),
  visao: VisaoCalendarioSchema,
  escalas: z.array(EscalaAssistenciaSchema),
  espacos: z.array(EspacoEscalaCalendarioSchema),
  plantoes: z.array(PlantaoCalendarioSchema),
  resumo: ResumoCalendarioSchema,
  coberturaPlanejadaDisponivel: z.literal(true),
});

export type VisaoCalendario = z.infer<typeof VisaoCalendarioSchema>;
export type StatusVisualCalendario = z.infer<typeof StatusVisualCalendarioSchema>;
export type StatusFinanceiroCalendario = z.infer<typeof StatusFinanceiroCalendarioSchema>;
export type ProfissionalCalendario = z.infer<typeof ProfissionalCalendarioSchema>;
export type PlantaoCalendario = z.infer<typeof PlantaoCalendarioSchema>;
export type TipoEscalaAssistencia = z.infer<typeof TipoEscalaAssistenciaSchema>;
export type TipoTurnoEscala = z.infer<typeof TipoTurnoEscalaSchema>;
export type StatusEspacoEscala = z.infer<typeof StatusEspacoEscalaSchema>;
export type CriarEscalaAssistenciaBody = z.output<typeof CriarEscalaAssistenciaBodySchema>;
export type EscalarFamiliarBody = z.output<typeof EscalarFamiliarBodySchema>;
export type DesativarEspacoBody = z.output<typeof DesativarEspacoBodySchema>;
export type AtualizarObservacaoEspacoBody = z.output<typeof AtualizarObservacaoEspacoBodySchema>;
export type AtualizarHorarioEspacoBody = z.output<typeof AtualizarHorarioEspacoBodySchema>;
export type PreferenciaValoresCalendario = z.infer<typeof PreferenciaValoresCalendarioSchema>;
export type EscalaAssistencia = z.infer<typeof EscalaAssistenciaSchema>;
export type EspacoEscalaCalendario = z.infer<typeof EspacoEscalaCalendarioSchema>;
export type PreviaEscalaAssistencia = z.infer<typeof PreviaEscalaAssistenciaSchema>;
export type AtivarEscalaAssistenciaBody = z.infer<typeof AtivarEscalaAssistenciaBodySchema>;
export type ResumoCalendario = z.infer<typeof ResumoCalendarioSchema>;
export type CalendarioAssistencia = z.infer<typeof CalendarioAssistenciaSchema>;
export type CalendarioQuery = z.output<typeof CalendarioQuerySchema>;
