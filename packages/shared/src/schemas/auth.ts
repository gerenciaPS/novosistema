import { z } from 'zod';

import { TipoUsuarioSchema, UsuarioSchema } from './usuario';

export const TipoCadastroSchema = TipoUsuarioSchema.exclude(['gestor_escala', 'empresa', 'admin']);

export const SenhaSchema = z
  .string()
  .min(8, 'A senha deve ter pelo menos 8 caracteres')
  .max(72, 'A senha deve ter no maximo 72 caracteres')
  .regex(/[a-z]/, 'Inclua pelo menos uma letra minuscula')
  .regex(/[A-Z]/, 'Inclua pelo menos uma letra maiuscula')
  .regex(/[0-9]/, 'Inclua pelo menos um numero')
  .regex(/[^A-Za-z0-9]/, 'Inclua pelo menos um caractere especial');

const EmailSchema = z.string().trim().email('Informe um email valido').max(200).toLowerCase();

export const RegistrarBodySchema = z.object({
  email: EmailSchema,
  senha: SenhaSchema,
  tipo: TipoCadastroSchema,
  aceiteTermos: z.literal(true, {
    errorMap: () => ({ message: 'E necessario aceitar os termos para criar a conta' }),
  }),
});

export const LoginBodySchema = z.object({
  email: EmailSchema,
  senha: z.string().min(1, 'Informe sua senha'),
});

export const EmailBodySchema = z.object({ email: EmailSchema });

export const VerificarEmailQuerySchema = z.object({
  token_hash: z.string().min(20),
  type: z.literal('email').default('email'),
});

export const RedefinirSenhaBodySchema = z.union([
  z.object({
    tokenHash: z.string().min(20),
    senha: SenhaSchema,
  }),
  z.object({
    accessToken: z.string().min(20),
    refreshToken: z.string().min(1),
    senha: SenhaSchema,
  }),
]);

export const AuthSessionSchema = z.object({
  accessToken: z.string().min(1),
  expiresIn: z.number().int().positive(),
  usuario: UsuarioSchema,
});

export const MfaCodigoSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Informe o codigo de 6 digitos');

export const MfaVerificarBodySchema = z.object({
  factorId: z.string().uuid(),
  codigo: MfaCodigoSchema,
});

export const MfaRecoveryCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-HJ-NP-Z2-9]{4}(?:-[A-HJ-NP-Z2-9]{4}){2}$/, 'Informe um codigo de recuperacao valido');

export const MfaRecoverBodySchema = z.object({
  codigoRecuperacao: MfaRecoveryCodeSchema,
});

export const MfaRecoveryCodesSchema = z.object({
  codigos: z.array(MfaRecoveryCodeSchema).length(10),
});

export const AuthResultSchema = z.discriminatedUnion('mfaRequired', [
  AuthSessionSchema.extend({ mfaRequired: z.literal(false) }),
  z.object({
    mfaRequired: z.literal(true),
    accessToken: z.string().min(1),
    expiresIn: z.number().int().positive(),
    factorId: z.string().uuid(),
  }),
]);

export const MfaSetupSchema = z.object({
  factorId: z.string().uuid(),
  qrCode: z.string().min(1),
  segredo: z.string().min(1),
  uri: z.string().startsWith('otpauth://'),
});

export type RegistrarBody = z.infer<typeof RegistrarBodySchema>;
export type LoginBody = z.infer<typeof LoginBodySchema>;
export type RedefinirSenhaBody = z.infer<typeof RedefinirSenhaBodySchema>;
export type AuthSession = z.infer<typeof AuthSessionSchema>;
export type MfaVerificarBody = z.infer<typeof MfaVerificarBodySchema>;
export type MfaRecoverBody = z.infer<typeof MfaRecoverBodySchema>;
export type MfaRecoveryCodes = z.infer<typeof MfaRecoveryCodesSchema>;
export type AuthResult = z.infer<typeof AuthResultSchema>;
export type MfaSetup = z.infer<typeof MfaSetupSchema>;
