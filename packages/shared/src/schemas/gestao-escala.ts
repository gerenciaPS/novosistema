import { z } from 'zod';

const EmailSchema = z.string().trim().email('Informe um email valido').max(200).toLowerCase();

export const CategoriaCompartilhamentoGestorSchema = z.enum([
  'contato_endereco',
  'preferencias_rotina',
]);

export const OrigemVinculoGestorSchema = z.enum(['administrador', 'familia']);
export const StatusVinculoGestorSchema = z.enum(['ativo', 'revogado']);
export const TipoPagadorEscalaSchema = z.enum(['empresa', 'familia']);
export const StatusPagadorEscalaSchema = z.enum(['pendente', 'ativo', 'inativo']);
export const VisaoSemanalGestaoSchema = z.enum(['profissional', 'pagador']);
export const CargoGestorEscalaSchema = z.enum(['gestor_escala', 'supervisora_enfermagem']);
const DateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe uma data valida');

export const ConvidarGestorEscalaBodySchema = z.object({
  email: EmailSchema,
  nomeCompleto: z.string().trim().min(3).max(160),
  cargo: CargoGestorEscalaSchema.default('gestor_escala'),
});

export const CriarVinculoGestorBodySchema = z.object({
  gestorEmail: EmailSchema,
  familiaEmail: EmailSchema.optional(),
});

export const VinculoGestorIdParamSchema = z.object({ vinculoId: z.string().uuid() });

export const AtualizarCompartilhamentoGestorBodySchema = z.object({
  categoria: CategoriaCompartilhamentoGestorSchema,
  habilitado: z.boolean(),
});

export const AtualizarPagadorEmpresaBodySchema = z.object({
  nome: z.string().trim().min(3).max(160),
  cnpj: z
    .string()
    .transform((value) => value.replace(/\D/g, ''))
    .pipe(z.string().regex(/^\d{14}$/, 'Informe um CNPJ valido')),
});

export const SemanaGestaoQuerySchema = z
  .object({
    inicio: DateSchema,
    visao: VisaoSemanalGestaoSchema.default('profissional'),
  })
  .refine((value) => new Date(`${value.inicio}T12:00:00-03:00`).getDay() === 1, {
    path: ['inicio'],
    message: 'A semana deve comecar em uma segunda-feira.',
  });

export const ConfirmarRiscoSemanalBodySchema = z.object({
  plantaoId: z.string().uuid(),
});

export const CriarConviteGestorBodySchema = z.object({
  espacoId: z.string().uuid(),
  profissionalId: z.string().uuid(),
  aceitarRiscoDuracao: z.boolean().default(false),
});

export const FechamentoMesQuerySchema = z.object({
  mes: DateSchema.refine((value) => value.endsWith('-01'), 'Informe o primeiro dia do mes.'),
  pagadorId: z.string().uuid(),
});

export const EspacoFechamentoIdParamSchema = z.object({ espacoId: z.string().uuid() });

export const AtualizarNecessidadeEspacoBodySchema = z.object({ necessario: z.boolean() });

export const RegistrarDisponibilidadeBodySchema = z.object({
  pagadorId: z.string().uuid(),
  mes: DateSchema.refine((value) => value.endsWith('-01'), 'Informe o primeiro dia do mes.'),
  profissionalId: z.string().uuid(),
  textoResposta: z.string().trim().max(5000).default(''),
  espacoIds: z.array(z.string().uuid()).min(1).max(62),
  aceitarRiscoDuracao: z.boolean().default(false),
});

export const AuditoriaGestaoQuerySchema = z
  .object({
    inicio: DateSchema,
    fim: DateSchema,
    profissionalId: z.string().uuid().optional(),
    pagadorId: z.string().uuid().optional(),
    atorId: z.string().uuid().optional(),
  })
  .refine((value) => value.fim >= value.inicio, {
    path: ['fim'],
    message: 'A data final deve ser igual ou posterior a inicial.',
  });

export const ConviteGestorEscalaSchema = z.object({
  usuarioId: z.string().uuid(),
  email: EmailSchema,
  nomeCompleto: z.string().min(1),
  mensagem: z.string().min(1),
});

export const VinculoGestorFamiliaSchema = z.object({
  id: z.string().uuid(),
  gestorId: z.string().uuid(),
  gestorNome: z.string().min(1),
  gestorEmail: EmailSchema,
  familiaId: z.string().uuid(),
  familiaNome: z.string().min(1),
  familiaEmail: EmailSchema,
  origem: OrigemVinculoGestorSchema,
  status: StatusVinculoGestorSchema,
  contatoEndereco: z.boolean(),
  preferenciasRotina: z.boolean(),
  criadoEm: z.string().datetime({ offset: true }),
  revogadoEm: z.string().datetime({ offset: true }).nullable(),
});

export const PagadorEscalaSchema = z.object({
  id: z.string().uuid(),
  tipo: TipoPagadorEscalaSchema,
  nome: z.string().min(1),
  documento: z.string().nullable(),
  documentoCadastrado: z.boolean(),
  familiaId: z.string().uuid().nullable(),
  status: StatusPagadorEscalaSchema,
});

export const ProfissionalGestaoEscalaSchema = z.object({
  id: z.string().uuid(),
  nome: z.string().min(1),
  categoria: z.enum(['cuidador', 'tecnico', 'enfermeiro']),
});

export const PlantaoSemanaGestaoSchema = z.object({
  id: z.string().uuid(),
  pacienteId: z.string().uuid(),
  pacienteNome: z.string().min(1),
  profissionalId: z.string().uuid(),
  pagadorId: z.string().uuid(),
  inicio: z.string().datetime({ offset: true }),
  fim: z.string().datetime({ offset: true }),
  dataLocal: DateSchema,
  turno: z.enum(['diurno', 'noturno']),
  status: z.string().min(1),
  convitePendente: z.boolean(),
  confirmadoNoLimite: z.boolean(),
  excedeLimiteSemanal: z.boolean(),
  riscoConfirmado: z.boolean(),
  confirmadosNaSemana: z.number().int().nonnegative(),
  pendentesNaSemana: z.number().int().nonnegative(),
});

export const EspacoSemanaGestaoSchema = z.object({
  id: z.string().uuid(),
  pacienteId: z.string().uuid(),
  pacienteNome: z.string().min(1),
  pagadorId: z.string().uuid(),
  inicio: z.string().datetime({ offset: true }),
  fim: z.string().datetime({ offset: true }),
  dataLocal: DateSchema,
  turno: z.enum(['diurno', 'noturno']),
  status: z.enum(['vago', 'familiar', 'desativado', 'folga_escala']),
  disponivel: z.boolean(),
});

export const SemanaGestaoEscalaSchema = z.object({
  inicio: DateSchema,
  fim: DateSchema,
  visao: VisaoSemanalGestaoSchema,
  profissionais: z.array(ProfissionalGestaoEscalaSchema),
  pagadores: z.array(PagadorEscalaSchema),
  plantoes: z.array(PlantaoSemanaGestaoSchema),
  espacos: z.array(EspacoSemanaGestaoSchema),
});

export const ConviteGestorCriadoSchema = z.object({
  plantaoId: z.string().uuid(),
  status: z.literal('convite_enviado'),
});

export const EspacoFechamentoMesSchema = z.object({
  id: z.string().uuid(),
  pacienteId: z.string().uuid(),
  pacienteNome: z.string().min(1),
  pagadorId: z.string().uuid(),
  inicio: z.string().datetime({ offset: true }),
  fim: z.string().datetime({ offset: true }),
  dataLocal: DateSchema,
  turno: z.enum(['diurno', 'noturno']),
  situacao: z.enum(['aberto', 'nao_necessario', 'coberto', 'desativado', 'folga']),
  podeAlterarNecessidade: z.boolean(),
});

export const DisponibilidadeRegistradaSchema = z.object({
  respostaId: z.string().uuid(),
  quantidadeConvites: z.number().int().positive(),
  status: z.literal('convites_nao_confirmados'),
});

export const RegistroAuditoriaGestaoSchema = z.object({
  id: z.string().uuid(),
  plantaoId: z.string().uuid(),
  acao: z.enum(['criado', 'editado', 'excluido']),
  profissionalId: z.string().uuid().nullable(),
  profissionalNome: z.string().nullable(),
  pagadorId: z.string().uuid().nullable(),
  pagadorNome: z.string().nullable(),
  atorId: z.string().uuid().nullable(),
  atorEmail: z.string().email().nullable(),
  inicioPlantao: z.string().datetime({ offset: true }).nullable(),
  statusAnterior: z.string().nullable(),
  statusNovo: z.string().nullable(),
  criadoEm: z.string().datetime({ offset: true }),
});

export const AceiteRiscoSemanalSchema = z.object({
  plantaoId: z.string().uuid(),
  quantidadeConfirmada: z.number().int().min(3),
  semanaInicio: DateSchema,
  confirmadoEm: z.string().datetime({ offset: true }),
});

export type CategoriaCompartilhamentoGestor = z.infer<typeof CategoriaCompartilhamentoGestorSchema>;
export type ConvidarGestorEscalaBody = z.infer<typeof ConvidarGestorEscalaBodySchema>;
export type CriarVinculoGestorBody = z.infer<typeof CriarVinculoGestorBodySchema>;
export type AtualizarCompartilhamentoGestorBody = z.infer<
  typeof AtualizarCompartilhamentoGestorBodySchema
>;
export type ConviteGestorEscala = z.infer<typeof ConviteGestorEscalaSchema>;
export type VinculoGestorFamilia = z.infer<typeof VinculoGestorFamiliaSchema>;
export type AtualizarPagadorEmpresaBody = z.infer<typeof AtualizarPagadorEmpresaBodySchema>;
export type PagadorEscala = z.infer<typeof PagadorEscalaSchema>;
export type SemanaGestaoQuery = z.infer<typeof SemanaGestaoQuerySchema>;
export type SemanaGestaoEscala = z.infer<typeof SemanaGestaoEscalaSchema>;
export type ProfissionalGestaoEscala = z.infer<typeof ProfissionalGestaoEscalaSchema>;
export type PlantaoSemanaGestao = z.infer<typeof PlantaoSemanaGestaoSchema>;
export type AceiteRiscoSemanal = z.infer<typeof AceiteRiscoSemanalSchema>;
export type EspacoSemanaGestao = z.infer<typeof EspacoSemanaGestaoSchema>;
export type CriarConviteGestorBody = z.infer<typeof CriarConviteGestorBodySchema>;
export type ConviteGestorCriado = z.infer<typeof ConviteGestorCriadoSchema>;
export type FechamentoMesQuery = z.infer<typeof FechamentoMesQuerySchema>;
export type EspacoFechamentoMes = z.infer<typeof EspacoFechamentoMesSchema>;
export type AtualizarNecessidadeEspacoBody = z.infer<typeof AtualizarNecessidadeEspacoBodySchema>;
export type RegistrarDisponibilidadeBody = z.infer<typeof RegistrarDisponibilidadeBodySchema>;
export type DisponibilidadeRegistrada = z.infer<typeof DisponibilidadeRegistradaSchema>;
export type AuditoriaGestaoQuery = z.infer<typeof AuditoriaGestaoQuerySchema>;
export type RegistroAuditoriaGestao = z.infer<typeof RegistroAuditoriaGestaoSchema>;
