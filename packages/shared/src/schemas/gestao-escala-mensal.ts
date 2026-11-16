import { z } from 'zod';

const DateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe uma data valida');
const DateTimeSchema = z.string().datetime({ offset: true });
const TimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Informe um horario valido');

export const ModalidadeCasaEscalaSchema = z.enum([
  'vinte_quatro_horas',
  'somente_dia',
  'somente_noite',
  'dias_especificos',
]);
export const StatusCompetenciaEscalaSchema = z.enum(['rascunho', 'publicada', 'encerrada']);
export const TransportePlantaoSchema = z.enum([
  'nao_se_aplica',
  'uber_empresa',
  'uber_familia',
  'ja_pago',
  'reembolsar',
]);
export const DestinoFinanceiroEscalaSchema = z.enum(['empresa', 'familia']);
export const MotivoAlteracaoEscalaSchema = z.enum([
  'troca_profissional',
  'falta',
  'pedido_familia',
  'alteracao_demanda',
  'correcao_lancamento',
  'outro',
]);

export const PacienteGestaoParamSchema = z.object({ pacienteId: z.string().uuid() });
export const CompetenciaGestaoParamSchema = z.object({ competenciaId: z.string().uuid() });
export const EspacoGestaoParamSchema = z.object({ espacoId: z.string().uuid() });
export const PlantaoGestaoParamSchema = z.object({ plantaoId: z.string().uuid() });
export const MesGestaoQuerySchema = z.object({
  mes: DateSchema.refine((value) => value.endsWith('-01'), 'Informe o primeiro dia do mes.'),
});

export const SalvarConfiguracaoCasaBodySchema = z.object({
  modalidade: ModalidadeCasaEscalaSchema,
  diasSemana: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  horarioDiaInicio: TimeSchema,
  horarioDiaFim: TimeSchema,
  horarioNoiteInicio: TimeSchema,
  horarioNoiteFim: TimeSchema,
  valorPadrao: z.coerce.number().nonnegative().max(1_000_000),
  pagadorPadraoId: z.string().uuid().nullable(),
});

export const CriarEspacoExtraBodySchema = z
  .object({
    inicio: DateTimeSchema,
    fim: DateTimeSchema,
    valor: z.coerce.number().nonnegative().max(1_000_000),
    motivoCodigo: MotivoAlteracaoEscalaSchema.nullable().default(null),
    motivoTexto: z.string().trim().max(1000).nullable().default(null),
  })
  .refine((value) => new Date(value.fim) > new Date(value.inicio), {
    path: ['fim'],
    message: 'O fim deve ser posterior ao inicio.',
  });

export const AtribuirPlantoesMensaisBodySchema = z.object({
  espacoIds: z.array(z.string().uuid()).min(1).max(62),
  profissionalId: z.string().uuid(),
  valor: z.coerce.number().positive().max(1_000_000),
  pagadorId: z.string().uuid(),
  quemPaga: DestinoFinanceiroEscalaSchema,
  destinatarioNota: DestinoFinanceiroEscalaSchema,
  transporteTipo: TransportePlantaoSchema.default('nao_se_aplica'),
  transporteValor: z.coerce.number().nonnegative().max(1_000_000).default(0),
  observacoes: z.string().trim().max(2000).default(''),
  aceitarRiscoMei: z.boolean().default(false),
  motivoCodigo: MotivoAlteracaoEscalaSchema.nullable().default(null),
  motivoTexto: z.string().trim().max(1000).nullable().default(null),
});

export const EditarEspacoMensalBodySchema = z
  .object({
    plantaoId: z.string().uuid().nullable().default(null),
    inicio: DateTimeSchema,
    fim: DateTimeSchema,
    valor: z.coerce.number().nonnegative().max(1_000_000),
    observacoes: z.string().trim().max(2000).default(''),
    motivoCodigo: MotivoAlteracaoEscalaSchema.nullable().default(null),
    motivoTexto: z.string().trim().max(1000).nullable().default(null),
  })
  .refine((value) => new Date(value.fim) > new Date(value.inicio), {
    path: ['fim'],
    message: 'O fim deve ser posterior ao inicio.',
  });

export const CancelarPlantaoMensalBodySchema = z.object({
  motivoCodigo: MotivoAlteracaoEscalaSchema,
  motivoTexto: z.string().trim().min(3).max(1000),
});

export const VincularGestorPacienteBodySchema = z.object({
  gestorEmail: z.string().trim().email(),
  pacienteId: z.string().uuid(),
});

export const CasaGestaoMensalSchema = z.object({
  pacienteId: z.string().uuid(),
  pacienteNome: z.string().min(1),
  familiaId: z.string().uuid(),
  configuracaoId: z.string().uuid().nullable(),
  modalidade: ModalidadeCasaEscalaSchema.nullable(),
  diasSemana: z.array(z.number().int().min(0).max(6)),
  horarioDiaInicio: TimeSchema.nullable(),
  horarioDiaFim: TimeSchema.nullable(),
  horarioNoiteInicio: TimeSchema.nullable(),
  horarioNoiteFim: TimeSchema.nullable(),
  valorPadrao: z.number().nonnegative().nullable(),
  pagadorPadraoId: z.string().uuid().nullable(),
});

export const EspacoGestaoMensalSchema = z.object({
  competenciaId: z.string().uuid(),
  competenciaStatus: StatusCompetenciaEscalaSchema,
  espacoId: z.string().uuid(),
  inicio: DateTimeSchema,
  fim: DateTimeSchema,
  tipoTurno: z.enum(['diurno_12h', 'noturno_12h', 'oito_horas', 'customizado']),
  origem: z.enum(['padrao', 'extra']),
  espacoStatus: z.enum(['vago', 'familiar', 'desativado', 'folga_escala']),
  valorEstimado: z.number().nonnegative(),
  plantaoId: z.string().uuid().nullable(),
  plantaoStatus: z.string().nullable(),
  profissionalId: z.string().uuid().nullable(),
  profissionalNome: z.string().nullable(),
  categoria: z.string().nullable(),
  valorBruto: z.number().nonnegative().nullable(),
  pagadorId: z.string().uuid().nullable(),
  quemPaga: DestinoFinanceiroEscalaSchema.nullable(),
  destinatarioNota: DestinoFinanceiroEscalaSchema.nullable(),
  transporteTipo: TransportePlantaoSchema.nullable(),
  transporteValor: z.number().nonnegative().nullable(),
  observacoes: z.string().nullable(),
  possuiHistorico: z.boolean(),
});

export const AtribuicaoMensalResultadoSchema = z.object({
  plantaoIds: z.array(z.string().uuid()),
  quantidade: z.number().int().positive(),
});

export const HistoricoEspacoGestaoSchema = z.object({
  id: z.string().uuid(),
  acao: z.string(),
  atorEmail: z.string().email().nullable(),
  motivoCodigo: z.string().nullable(),
  motivoTexto: z.string().nullable(),
  camposAlterados: z.array(z.string()),
  estadoAnterior: z.record(z.string(), z.unknown()),
  estadoNovo: z.record(z.string(), z.unknown()),
  criadoEm: DateTimeSchema,
});

export type ModalidadeCasaEscala = z.infer<typeof ModalidadeCasaEscalaSchema>;
export type SalvarConfiguracaoCasaBody = z.output<typeof SalvarConfiguracaoCasaBodySchema>;
export type CriarEspacoExtraBody = z.output<typeof CriarEspacoExtraBodySchema>;
export type AtribuirPlantoesMensaisBody = z.output<typeof AtribuirPlantoesMensaisBodySchema>;
export type EditarEspacoMensalBody = z.output<typeof EditarEspacoMensalBodySchema>;
export type CancelarPlantaoMensalBody = z.output<typeof CancelarPlantaoMensalBodySchema>;
export type VincularGestorPacienteBody = z.output<typeof VincularGestorPacienteBodySchema>;
export type CasaGestaoMensal = z.infer<typeof CasaGestaoMensalSchema>;
export type EspacoGestaoMensal = z.infer<typeof EspacoGestaoMensalSchema>;
export type AtribuicaoMensalResultado = z.infer<typeof AtribuicaoMensalResultadoSchema>;
export type HistoricoEspacoGestao = z.infer<typeof HistoricoEspacoGestaoSchema>;
