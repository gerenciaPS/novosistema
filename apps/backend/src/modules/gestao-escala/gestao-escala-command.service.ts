import { randomBytes } from 'node:crypto';

import {
  ConviteGestorEscalaSchema,
  type ConvidarGestorEscalaBody,
  type Usuario,
} from '@quero-cuidar/shared';

import { env } from '../../config/env';
import { createSupabaseAuthClient, supabaseAdmin } from '../../config/supabase';
import { mapGestaoEscalaError } from './gestao-escala.errors';

export async function convidarGestorCommand(usuario: Usuario, input: ConvidarGestorEscalaBody) {
  const temporaryPassword = `${randomBytes(24).toString('base64url')}Aa1!`;
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: input.email,
    password: temporaryPassword,
    email_confirm: true,
    user_metadata: {
      tipo: 'gestor_escala',
      nome_completo: input.nomeCompleto,
      cargo_gestao: input.cargo,
    },
  });
  if (error || !data.user) throw mapGestaoEscalaError(error ?? {});

  try {
    const { error: profileError } = await supabaseAdmin.from('perfis_gestor_escala').insert({
      usuario_id: data.user.id,
      nome_completo: input.nomeCompleto,
      convidado_por: usuario.id,
      cargo: input.cargo,
    });
    if (profileError) throw profileError;
    const { error: userError } = await supabaseAdmin
      .from('usuarios')
      .update({ perfil_completo: true })
      .eq('id', data.user.id);
    if (userError) throw userError;
    const { error: recoveryError } = await createSupabaseAuthClient().auth.resetPasswordForEmail(
      input.email,
      { redirectTo: `${env.FRONTEND_URL}/redefinir-senha` },
    );
    if (recoveryError) throw recoveryError;
  } catch (error) {
    await supabaseAdmin.auth.admin.deleteUser(data.user.id).catch(() => undefined);
    throw mapGestaoEscalaError((error ?? {}) as { code?: string; message?: string });
  }

  return ConviteGestorEscalaSchema.parse({
    usuarioId: data.user.id,
    email: input.email,
    nomeCompleto: input.nomeCompleto,
    mensagem: 'Convite criado. O gestor recebera um link seguro para definir a senha.',
  });
}
