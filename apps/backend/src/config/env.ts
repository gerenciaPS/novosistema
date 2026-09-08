import 'dotenv/config';

import { z } from 'zod';

const BooleanEnvSchema = z.preprocess((value) => {
  if (typeof value !== 'string') return value;
  if (value.toLowerCase() === 'true') return true;
  if (value.toLowerCase() === 'false') return false;
  return value;
}, z.boolean());

export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    FRONTEND_URL: z.string().url().default('http://localhost:5173'),
    FRONTEND_ADDITIONAL_ORIGINS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean),
      )
      .pipe(z.array(z.string().url())),
    NETLIFY_PROXY_SECRET: z.string().min(32).optional().or(z.literal('')),
    NETLIFY_SITE_ID: z.string().uuid().optional().or(z.literal('')),
    SUPABASE_URL: z.string().url().default('http://127.0.0.1:54321'),
    SUPABASE_ANON_KEY: z.string().default('local-anon-key'),
    SUPABASE_SERVICE_ROLE_KEY: z.string().default('local-service-role-key'),
    MFA_RECOVERY_CODE_PEPPER: z.string().min(32).default('local-mfa-recovery-pepper-change-me'),
    AUTH_ATTEMPT_KEY_PEPPER: z.string().min(32).default('local-auth-attempt-pepper-change-me'),
    REDIS_URL: z.string().url().optional().or(z.literal('')),
    ASAAS_API_KEY: z.string().optional().or(z.literal('')),
    ASAAS_BASE_URL: z.string().url().default('https://api-sandbox.asaas.com/v3'),
    ASAAS_WEBHOOK_TOKEN: z.string().optional().or(z.literal('')),
    ASAAS_ENABLED: BooleanEnvSchema.default(false),
    REPUTACAO_WORKER_ENABLED: BooleanEnvSchema.default(false),
    MATERIAIS_WORKER_ENABLED: BooleanEnvSchema.default(false),
    PLANTOES_WORKER_ENABLED: BooleanEnvSchema.default(false),
    NOTIFICACOES_WORKER_ENABLED: BooleanEnvSchema.default(false),
    WEB_PUSH_ENABLED: BooleanEnvSchema.default(false),
    VAPID_PUBLIC_KEY: z.string().optional().or(z.literal('')),
    VAPID_PRIVATE_KEY: z.string().optional().or(z.literal('')),
    VAPID_SUBJECT: z.string().default('mailto:suporte@example.com'),
    RESEND_API_KEY: z.string().optional().or(z.literal('')),
    EMAIL_FROM: z.string().default('Quero Cuidar <nao-responda@example.com>'),
    EMAIL_ENABLED: BooleanEnvSchema.default(false),
    GOOGLE_MAPS_API_KEY: z.string().optional().or(z.literal('')),
    MAPS_ENABLED: BooleanEnvSchema.default(true),
    WHATSAPP_ENABLED: BooleanEnvSchema.default(false),
    WHATSAPP_ACCESS_TOKEN: z.string().optional().or(z.literal('')),
    WHATSAPP_PHONE_NUMBER_ID: z.string().optional().or(z.literal('')),
    WHATSAPP_GRAPH_VERSION: z
      .string()
      .regex(/^v\d+\.\d+$/)
      .optional()
      .or(z.literal('')),
    WHATSAPP_TEMPLATE_LANGUAGE: z.string().default('pt_BR'),
    CHECKIN_EXCEPTION_ENABLED: BooleanEnvSchema.default(true),
    SESSION_REQUIRED: BooleanEnvSchema.default(false),
  })
  // A validacao cruza flags, credenciais e isolamento sandbox/producao.
  // eslint-disable-next-line complexity
  .superRefine((value, ctx) => {
    if (value.EMAIL_ENABLED && !value.RESEND_API_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['RESEND_API_KEY'],
        message: 'RESEND_API_KEY e obrigatoria quando EMAIL_ENABLED=true',
      });
    }

    if (value.WEB_PUSH_ENABLED && (!value.VAPID_PUBLIC_KEY || !value.VAPID_PRIVATE_KEY)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['VAPID_PUBLIC_KEY'],
        message: 'As chaves VAPID sao obrigatorias quando WEB_PUSH_ENABLED=true',
      });
    }

    if (
      value.WHATSAPP_ENABLED &&
      (!value.WHATSAPP_ACCESS_TOKEN ||
        !value.WHATSAPP_PHONE_NUMBER_ID ||
        !value.WHATSAPP_GRAPH_VERSION)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['WHATSAPP_ACCESS_TOKEN'],
        message: 'Token, Phone Number ID e versao Graph sao obrigatorios para WhatsApp',
      });
    }

    if (value.ASAAS_ENABLED && (!value.ASAAS_API_KEY || !value.ASAAS_WEBHOOK_TOKEN)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ASAAS_API_KEY'],
        message: 'ASAAS_API_KEY e ASAAS_WEBHOOK_TOKEN sao obrigatorios quando ASAAS_ENABLED=true',
      });
    }

    if (
      value.NODE_ENV !== 'production' &&
      value.ASAAS_ENABLED &&
      !value.ASAAS_BASE_URL.includes('sandbox')
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ASAAS_BASE_URL'],
        message: 'Ambientes nao produtivos devem usar o sandbox do Asaas',
      });
    }

    if (value.SESSION_REQUIRED && !value.REDIS_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['REDIS_URL'],
        message: 'REDIS_URL e obrigatoria quando SESSION_REQUIRED=true',
      });
    }

    if (value.NODE_ENV !== 'production') return;

    if (!value.SESSION_REQUIRED) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['SESSION_REQUIRED'],
        message: 'SESSION_REQUIRED precisa estar habilitada em producao',
      });
    }

    if (!value.NETLIFY_PROXY_SECRET || !value.NETLIFY_SITE_ID) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['NETLIFY_PROXY_SECRET'],
        message: 'NETLIFY_PROXY_SECRET e NETLIFY_SITE_ID sao obrigatorios em producao',
      });
    }

    if (value.ASAAS_BASE_URL.includes('sandbox')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ASAAS_BASE_URL'],
        message: 'Producao nao pode usar o sandbox do Asaas',
      });
    }

    const secrets = [
      'SUPABASE_ANON_KEY',
      'SUPABASE_SERVICE_ROLE_KEY',
      'MFA_RECOVERY_CODE_PEPPER',
      'AUTH_ATTEMPT_KEY_PEPPER',
    ] as const;

    for (const key of secrets) {
      if (value[key].startsWith('dev-') || value[key].startsWith('local-')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `${key} precisa ser configurado com valor real em produção`,
        });
      }
    }
  });

export const env = EnvSchema.parse(process.env);
export type Env = typeof env;
