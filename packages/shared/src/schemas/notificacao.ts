import { z } from 'zod';

export const TipoNotificacaoSchema = z.enum([
  'convite_enviado',
  'interesse_manifestado',
  'familia_selecionou',
  'convite_aceito',
  'convite_recusado',
  'plantao_cancelado_profissional',
  'documento_aprovado',
  'documento_rejeitado',
  'checkin_realizado',
  'checkout_realizado',
  'presenca_excepcional_solicitada',
  'presenca_excepcional_aprovada',
  'presenca_excepcional_recusada',
  'presenca_excepcional_lembrete',
  'presenca_excepcional_expirada',
  'transferencia_paciente_solicitada',
  'transferencia_paciente_aceita',
  'transferencia_paciente_recusada',
  'transferencia_paciente_cancelada',
  'transferencia_paciente_expirada',
  'plantao_iniciando',
  'plantao_finalizado',
  'intercorrencia_registrada',
  'pagamento_confirmado',
  'avaliacao_recebida',
  'estoque_critico',
  'resumo_diario',
  'lembrete_recompra',
  'plantao_expirado',
  'reagendamento_solicitado',
  'reagendamento_aceito',
  'reagendamento_recusado',
  'recorrencia_solicitada',
  'recorrencia_aceita',
  'recorrencia_recusada',
]);
export const CanalNotificacaoSchema = z.enum(['plataforma', 'email', 'push', 'whatsapp']);

export const NotificacaoSchema = z.object({
  id: z.string().uuid(),
  tipo: TipoNotificacaoSchema,
  titulo: z.string(),
  mensagem: z.string(),
  canal: CanalNotificacaoSchema,
  plantaoId: z.string().uuid().nullable(),
  payload: z.record(z.unknown()),
  lidaEm: z.string().datetime({ offset: true }).nullable(),
  criadaEm: z.string().datetime({ offset: true }),
});
export const NotificacoesQuerySchema = z.object({
  lida: z.preprocess((value) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  }, z.boolean().optional()),
});
export const NotificacaoIdParamSchema = z.object({ id: z.string().uuid() });

export const PreferenciasNotificacaoSchema = z.object({
  push: z.boolean(),
  email: z.boolean(),
  whatsapp: z.boolean(),
  resumoDiarioEmail: z.boolean(),
  horarioResumo: z.number().int().min(0).max(23),
  tiposSilenciados: z.array(TipoNotificacaoSchema),
});
export const AtualizarPreferenciasNotificacaoBodySchema = PreferenciasNotificacaoSchema;

const TelefoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{9,14}$/, 'Informe o telefone com DDD e codigo do pais.');
export const CriarContatoExternoBodySchema = z.object({
  nome: z.string().trim().min(2).max(200),
  telefone: TelefoneSchema,
  parentesco: z.string().trim().max(50).default(''),
  receberCheckin: z.boolean().default(true),
  receberIntercorrencia: z.boolean().default(true),
});
export const ContatoExternoSchema = CriarContatoExternoBodySchema.extend({
  id: z.string().uuid(),
  criadoEm: z.string().datetime({ offset: true }),
});
export const ContatoExternoIdParamSchema = z.object({ id: z.string().uuid() });

export const WebPushSubscriptionBodySchema = z.object({
  endpoint: z.string().url().max(2000),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({ p256dh: z.string().min(20).max(500), auth: z.string().min(8).max(500) }),
});

export const PermissaoAcessoExternoSchema = z.enum([
  'leitura',
  'leitura_orientacoes',
  'leitura_edicao',
]);
export const CriarAcessoExternoBodySchema = z.object({
  pacienteId: z.string().uuid(),
  nome: z.string().trim().min(2).max(200),
  email: z.string().trim().email().max(320),
  especialidade: z.string().trim().min(2).max(100),
  permissao: PermissaoAcessoExternoSchema,
  expiraEm: z
    .string()
    .datetime({ offset: true })
    .refine((value) => new Date(value) > new Date(), {
      message: 'A expiracao deve estar no futuro.',
    }),
});
export const AcessoExternoSchema = z.object({
  id: z.string().uuid(),
  pacienteId: z.string().uuid(),
  nome: z.string(),
  email: z.string().email(),
  especialidade: z.string(),
  permissao: PermissaoAcessoExternoSchema,
  expiraEm: z.string().datetime({ offset: true }),
  revogadoEm: z.string().datetime({ offset: true }).nullable(),
  ultimoAcessoEm: z.string().datetime({ offset: true }).nullable(),
  criadoEm: z.string().datetime({ offset: true }),
});
export const ConviteAcessoExternoSchema = z.object({
  id: z.string().uuid(),
  link: z.string().url(),
  senhaTemporaria: z.string().min(8),
});
export const SessaoAcessoExternoSchema = z.object({
  acessoId: z.string().uuid(),
  nome: z.string(),
  especialidade: z.string(),
  permissao: PermissaoAcessoExternoSchema,
  expiraEm: z.string().datetime({ offset: true }),
  paciente: z.object({ id: z.string().uuid(), nomeCompleto: z.string() }),
  prontuarios: z.array(
    z.object({
      id: z.string().uuid(),
      tipo: z.enum(['tipo1', 'tipo2', 'tipo3']),
      status: z.enum(['rascunho', 'finalizado']),
      descricaoCuidado: z.string(),
      intercorrencias: z.string(),
      atualizadoEm: z.string().datetime({ offset: true }),
    }),
  ),
});
export const AcessoExternoIdParamSchema = z.object({ id: z.string().uuid() });
export const AcessoExternoCredenciaisBodySchema = z.object({
  token: z.string().min(32).max(200),
  senha: z.string().min(8).max(100),
});
export const OrientacaoExternaBodySchema = AcessoExternoCredenciaisBodySchema.extend({
  prontuarioId: z.string().uuid(),
  orientacao: z.string().trim().min(3).max(5000),
});

export type Notificacao = z.infer<typeof NotificacaoSchema>;
export type PreferenciasNotificacao = z.infer<typeof PreferenciasNotificacaoSchema>;
export type AtualizarPreferenciasNotificacao = z.infer<
  typeof AtualizarPreferenciasNotificacaoBodySchema
>;
export type CriarContatoExternoBody = z.output<typeof CriarContatoExternoBodySchema>;
export type ContatoExterno = z.infer<typeof ContatoExternoSchema>;
export type WebPushSubscriptionBody = z.infer<typeof WebPushSubscriptionBodySchema>;
export type CriarAcessoExternoBody = z.infer<typeof CriarAcessoExternoBodySchema>;
export type AcessoExterno = z.infer<typeof AcessoExternoSchema>;
export type ConviteAcessoExterno = z.infer<typeof ConviteAcessoExternoSchema>;
export type SessaoAcessoExterno = z.infer<typeof SessaoAcessoExternoSchema>;
export type AcessoExternoCredenciaisBody = z.infer<typeof AcessoExternoCredenciaisBodySchema>;
export type OrientacaoExternaBody = z.infer<typeof OrientacaoExternaBodySchema>;
