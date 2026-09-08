import { describe, expect, it } from 'vitest';

import { EnvSchema } from '../env';

describe('configuracao de ambiente', () => {
  it('normaliza origens adicionais separadas por virgula', () => {
    const parsed = EnvSchema.parse({
      FRONTEND_ADDITIONAL_ORIGINS: 'https://querocuidar.com.br, https://www.querocuidar.com.br',
    });

    expect(parsed.FRONTEND_ADDITIONAL_ORIGINS).toEqual([
      'https://querocuidar.com.br',
      'https://www.querocuidar.com.br',
    ]);
  });

  it('interpreta explicitamente strings true e false nas feature flags', () => {
    const parsed = EnvSchema.parse({
      EMAIL_ENABLED: 'false',
      ASAAS_ENABLED: 'true',
      ASAAS_API_KEY: 'sandbox-key',
      ASAAS_WEBHOOK_TOKEN: 'sandbox-webhook-token',
      MAPS_ENABLED: 'false',
    });

    expect(parsed.EMAIL_ENABLED).toBe(false);
    expect(parsed.ASAAS_ENABLED).toBe(true);
    expect(parsed.MAPS_ENABLED).toBe(false);
  });

  it('exige chave do Resend quando o envio esta habilitado', () => {
    expect(() => EnvSchema.parse({ EMAIL_ENABLED: 'true', RESEND_API_KEY: '' })).toThrow(
      'RESEND_API_KEY e obrigatoria quando EMAIL_ENABLED=true',
    );
  });

  it('exige o par de chaves VAPID quando Web Push esta habilitado', () => {
    expect(() =>
      EnvSchema.parse({ WEB_PUSH_ENABLED: 'true', VAPID_PUBLIC_KEY: '', VAPID_PRIVATE_KEY: '' }),
    ).toThrow('As chaves VAPID sao obrigatorias');
  });

  it('exige as credenciais oficiais quando WhatsApp esta habilitado', () => {
    expect(() => EnvSchema.parse({ WHATSAPP_ENABLED: 'true' })).toThrow(
      'Token, Phone Number ID e versao Graph sao obrigatorios',
    );
  });

  it('exige Redis quando a sessao distribuida esta habilitada', () => {
    expect(() => EnvSchema.parse({ SESSION_REQUIRED: 'true', REDIS_URL: '' })).toThrow(
      'REDIS_URL e obrigatoria quando SESSION_REQUIRED=true',
    );
  });

  it('nao permite desabilitar a sessao distribuida em producao', () => {
    expect(() =>
      EnvSchema.parse({
        NODE_ENV: 'production',
        SESSION_REQUIRED: 'false',
        SUPABASE_ANON_KEY: 'production-anon-key',
        SUPABASE_SERVICE_ROLE_KEY: 'production-service-key',
        MFA_RECOVERY_CODE_PEPPER: 'production-mfa-pepper-with-32-characters',
        AUTH_ATTEMPT_KEY_PEPPER: 'production-attempt-pepper-with-32-chars',
      }),
    ).toThrow('SESSION_REQUIRED precisa estar habilitada em producao');
  });

  it('exige a assinatura privada do Netlify em producao', () => {
    expect(() =>
      EnvSchema.parse({
        NODE_ENV: 'production',
        SESSION_REQUIRED: 'true',
        REDIS_URL: 'redis://127.0.0.1:6380',
        ASAAS_BASE_URL: 'https://api.asaas.com/v3',
        SUPABASE_ANON_KEY: 'production-anon-key',
        SUPABASE_SERVICE_ROLE_KEY: 'production-service-key',
        MFA_RECOVERY_CODE_PEPPER: 'production-mfa-pepper-with-32-characters',
        AUTH_ATTEMPT_KEY_PEPPER: 'production-attempt-pepper-with-32-chars',
      }),
    ).toThrow('NETLIFY_PROXY_SECRET e NETLIFY_SITE_ID sao obrigatorios em producao');
  });
});
