import { z } from 'zod';
import { StatusPlantaoSchema } from './plantao';

const TextoLongoSchema = z.string().trim().max(5000).default('');
const ListaTextoSchema = z.array(z.string().trim().min(1).max(200)).max(30).default([]);
const NumeroVitalSchema = z.number().finite().positive().nullable().default(null);

export const TipoProntuarioCompletoSchema = z.enum(['tipo1', 'tipo2', 'tipo3']);

export const CampoAdicionalTemplateProntuarioSchema = z.object({
  id: z.string().uuid(),
  rotulo: z.string().trim().min(2).max(120),
  obrigatorio: z.boolean(),
});
const AtividadesTemplateSchema = z.array(z.string().trim().min(1).max(200)).max(30);
const CamposTemplateSchema = z.array(CampoAdicionalTemplateProntuarioSchema).max(20);
export const SalvarTemplateProntuarioBodySchema = z.object({
  nome: z.string().trim().min(2).max(120),
  orientacoesProfissional: z.string().trim().max(3000).default(''),
  atividadesSugeridas: AtividadesTemplateSchema.default([]),
  camposAdicionais: CamposTemplateSchema.default([]),
});
export const TemplateProntuarioSchema = SalvarTemplateProntuarioBodySchema.extend({
  id: z.string().uuid(),
  pacienteId: z.string().uuid(),
  criadoEm: z.string().datetime({ offset: true }),
  atualizadoEm: z.string().datetime({ offset: true }),
});
export const TemplateProntuarioSnapshotSchema = SalvarTemplateProntuarioBodySchema.extend({
  capturadoEm: z.string().datetime({ offset: true }),
});
export const RespostasTemplateProntuarioSchema = z
  .record(z.string().uuid(), z.string().trim().max(2000))
  .refine((value) => Object.keys(value).length <= 20, 'O template aceita ate 20 respostas.');

export const MedicacaoProntuarioSchema = z.object({
  medicamento: z.string().trim().min(1).max(200),
  dose: z.string().trim().min(1).max(100),
  horario: z.string().trim().min(1).max(20),
  via: z.string().trim().min(1).max(80),
});

export const SinaisVitaisSchema = z.object({
  paSistolica: NumeroVitalSchema,
  paDiastolica: NumeroVitalSchema,
  fc: NumeroVitalSchema,
  fr: NumeroVitalSchema,
  temperatura: NumeroVitalSchema,
  saturacaoO2: NumeroVitalSchema,
  glicemia: NumeroVitalSchema,
});

export const DadosTipo1Schema = z.object({
  estadoGeral: TextoLongoSchema,
  nivelConsciencia: z.string().trim().max(50).default(''),
  humor: z.string().trim().max(50).default(''),
  segurancaAmbiente: ListaTextoSchema,
  riscoQueda: z.string().trim().max(20).default(''),
  avds: ListaTextoSchema,
  atividadesRealizadas: TextoLongoSchema,
  confirmacaoTecnica: z.boolean().default(false),
});

export const DadosTipo2Schema = z.object({
  estadoGeralInicial: TextoLongoSchema,
  mobilidade: z.string().trim().max(100).default(''),
  higiene: ListaTextoSchema,
  conforto: ListaTextoSchema,
  integridadePele: TextoLongoSchema,
  alimentacaoHidratacao: ListaTextoSchema,
  medicacoes: z.array(MedicacaoProntuarioSchema).max(30).default([]),
  eliminacoes: ListaTextoSchema,
  sinaisVitais: SinaisVitaisSchema,
  sono: TextoLongoSchema,
  orientacoesProximoPlantao: TextoLongoSchema,
});

export const DadosTipo3Schema = z.object({
  estadoClinico: TextoLongoSchema,
  suporteVital: ListaTextoSchema,
  dispositivos: ListaTextoSchema,
  procedimentos: ListaTextoSchema,
  sinaisVitais: SinaisVitaisSchema,
  nutricao: TextoLongoSchema,
  eliminacoes: ListaTextoSchema,
  integridadePele: TextoLongoSchema,
  intercorrenciasCriticas: TextoLongoSchema,
  condutaClinica: TextoLongoSchema,
  comunicacaoMedico: TextoLongoSchema,
});

export const DadosPediatricosSchema = z.object({
  orientacoesResponsavel: TextoLongoSchema,
  alertasPediatricos: z
    .object({ febre: z.boolean(), desidratacao: z.boolean(), sinaisGravidade: z.boolean() })
    .default({ febre: false, desidratacao: false, sinaisGravidade: false }),
  materiaisEducativos: ListaTextoSchema,
});

const BaseAtualizacaoSchema = z.object({
  descricaoCuidado: z.string().trim().max(5000),
  intercorrencias: z.string().trim().max(4000).default(''),
  tarefasExecutadas: z.boolean(),
  pediatrico: DadosPediatricosSchema.optional(),
  respostasTemplate: RespostasTemplateProntuarioSchema.optional(),
});

export const AtualizarProntuarioCompletoBodySchema = z.discriminatedUnion('tipo', [
  BaseAtualizacaoSchema.extend({ tipo: z.literal('tipo1'), dados: DadosTipo1Schema }),
  BaseAtualizacaoSchema.extend({ tipo: z.literal('tipo2'), dados: DadosTipo2Schema }),
  BaseAtualizacaoSchema.extend({ tipo: z.literal('tipo3'), dados: DadosTipo3Schema }),
]);

const ProntuarioCompletoBaseSchema = z.object({
  id: z.string().uuid(),
  plantaoId: z.string().uuid(),
  pacienteId: z.string().uuid(),
  profissionalId: z.string().uuid(),
  status: z.enum(['rascunho', 'finalizado']),
  plantaoStatus: StatusPlantaoSchema,
  variacaoPediatrica: z.boolean(),
  completo: z.boolean(),
  descricaoCuidado: z.string(),
  intercorrencias: z.string(),
  tarefasExecutadas: z.boolean(),
  pediatrico: DadosPediatricosSchema.nullable(),
  template: TemplateProntuarioSnapshotSchema.nullable().optional(),
  respostasTemplate: RespostasTemplateProntuarioSchema.optional(),
  pacienteNome: z.string().nullable(),
  profissionalNome: z.string().nullable(),
  criadoEm: z.string().datetime({ offset: true }),
  atualizadoEm: z.string().datetime({ offset: true }),
  assinadoEm: z.string().datetime({ offset: true }).nullable(),
  finalizadoEm: z.string().datetime({ offset: true }).nullable(),
});

export const ProntuarioCompletoSchema = z.discriminatedUnion('tipo', [
  ProntuarioCompletoBaseSchema.extend({ tipo: z.literal('tipo1'), dados: DadosTipo1Schema }),
  ProntuarioCompletoBaseSchema.extend({ tipo: z.literal('tipo2'), dados: DadosTipo2Schema }),
  ProntuarioCompletoBaseSchema.extend({ tipo: z.literal('tipo3'), dados: DadosTipo3Schema }),
]);

export const ProntuarioIdParamSchema = z.object({ id: z.string().uuid() });

export const CategoriaAnexoProntuarioSchema = z.enum([
  'foto_clinica',
  'grafico_sinais',
  'documento',
]);
export const MimeAnexoProntuarioSchema = z.enum([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const NomeAnexoProntuarioSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .refine(
    (value) =>
      !value.includes('/') &&
      !value.includes('\\') &&
      [...value].every((character) => character.charCodeAt(0) >= 32),
    'Informe um nome de arquivo válido',
  );
export const SolicitarAnexoProntuarioBodySchema = z.object({
  categoria: CategoriaAnexoProntuarioSchema,
  nomeOriginal: NomeAnexoProntuarioSchema,
  mimeType: MimeAnexoProntuarioSchema,
  tamanhoBytes: z
    .number()
    .int()
    .positive()
    .max(5 * 1024 * 1024),
  descricao: z.string().trim().max(500).default(''),
});
export const ConfirmarAnexoProntuarioBodySchema = SolicitarAnexoProntuarioBodySchema.extend({
  path: z.string().min(10).max(500),
});
export const AnexoProntuarioUploadTicketSchema = z.object({
  bucket: z.literal('documentos-paciente'),
  path: z.string().min(10).max(500),
  token: z.string().min(1),
});
export const AnexoProntuarioSchema = SolicitarAnexoProntuarioBodySchema.extend({
  id: z.string().uuid(),
  prontuarioId: z.string().uuid(),
  criadoPor: z.string().uuid(),
  urlAssinada: z.string().url(),
  criadoEm: z.string().datetime({ offset: true }),
});
export const AnexoProntuarioIdParamSchema = z.object({ anexoId: z.string().uuid() });

export type TipoProntuarioCompleto = z.infer<typeof TipoProntuarioCompletoSchema>;
export type AtualizarProntuarioCompletoBody = z.output<
  typeof AtualizarProntuarioCompletoBodySchema
>;
export type AtualizarProntuarioCompletoInput = z.input<
  typeof AtualizarProntuarioCompletoBodySchema
>;
export type ProntuarioCompleto = z.infer<typeof ProntuarioCompletoSchema>;
export type DadosTipo1 = z.infer<typeof DadosTipo1Schema>;
export type DadosTipo2 = z.infer<typeof DadosTipo2Schema>;
export type DadosTipo3 = z.infer<typeof DadosTipo3Schema>;
export type DadosPediatricos = z.infer<typeof DadosPediatricosSchema>;
export type MedicacaoProntuario = z.infer<typeof MedicacaoProntuarioSchema>;
export type SinaisVitais = z.infer<typeof SinaisVitaisSchema>;
export type CampoAdicionalTemplateProntuario = z.infer<
  typeof CampoAdicionalTemplateProntuarioSchema
>;
export type SalvarTemplateProntuarioBody = z.infer<typeof SalvarTemplateProntuarioBodySchema>;
export type TemplateProntuario = z.infer<typeof TemplateProntuarioSchema>;
export type TemplateProntuarioSnapshot = z.infer<typeof TemplateProntuarioSnapshotSchema>;
export type CategoriaAnexoProntuario = z.infer<typeof CategoriaAnexoProntuarioSchema>;
export type SolicitarAnexoProntuarioBody = z.infer<typeof SolicitarAnexoProntuarioBodySchema>;
export type ConfirmarAnexoProntuarioBody = z.infer<typeof ConfirmarAnexoProntuarioBodySchema>;
export type AnexoProntuarioUploadTicket = z.infer<typeof AnexoProntuarioUploadTicketSchema>;
export type AnexoProntuario = z.infer<typeof AnexoProntuarioSchema>;
