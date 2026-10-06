import type { SupabaseClient } from '@supabase/supabase-js';

export async function removeLocalTestUser(client: SupabaseClient, userId: string) {
  const { data: plantoes, error: plantoesError } = await client
    .from('plantoes')
    .select('id')
    .or(`familia_id.eq.${userId},profissional_id.eq.${userId},cancelado_por.eq.${userId}`);
  if (plantoesError) throw plantoesError;

  const plantaoIds = (plantoes ?? []).map(({ id }) => id as string);
  if (plantaoIds.length) {
    for (const table of [
      'desistencias_profissional_plantao',
      'avaliacoes',
      'consumos_material',
      'pagamentos',
    ] as const) {
      const { error } = await client.from(table).delete().in('plantao_id', plantaoIds);
      if (error) throw error;
    }
    const { error: removePlantoesError } = await client
      .from('plantoes')
      .delete()
      .in('id', plantaoIds);
    if (removePlantoesError) throw removePlantoesError;
  }

  // A auditoria operacional é intencionalmente restritiva em produção. No banco local,
  // removemos apenas eventos ligados ao usuário sintético depois das exclusões auditadas.
  const { error: auditError } = await client
    .from('escala_auditoria')
    .delete()
    .or(`familia_id.eq.${userId},profissional_id.eq.${userId},ator_id.eq.${userId}`);
  if (auditError) throw auditError;

  let lastError: unknown;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const { error: removeError } = await client.auth.admin.deleteUser(userId);
      if (!removeError) return;
      lastError = removeError;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
  }
  throw lastError;
}
