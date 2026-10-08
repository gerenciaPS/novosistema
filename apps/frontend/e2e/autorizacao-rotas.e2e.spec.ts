import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import {
  createLocalTestUser,
  localApiUrl,
  localBackendPost,
  localTestServices,
  loginLocalTestUser,
  seedLocalFamilySearchData,
} from './test-user';

const fakeId = '11111111-1111-4111-8111-111111111111';

test('bloqueia telas de outro perfil antes de consultar APIs protegidas', async ({ page }) => {
  const professional = await createLocalTestUser('cuidador');
  const forbiddenResponses: string[] = [];
  page.on('response', (response) => {
    if (response.status() === 403) forbiddenResponses.push(response.url());
  });

  try {
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill(professional.email);
    await page.getByLabel('Senha', { exact: true }).fill(professional.password);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/perfil\/completar$/);

    for (const route of [
      '/administracao/gestores',
      '/pacientes/novo',
      `/pacientes/${fakeId}`,
      `/pacientes/${fakeId}/editar`,
      `/pacientes/${fakeId}/materiais`,
      `/pacientes/${fakeId}/historico`,
      `/pacientes/${fakeId}/escalas/nova`,
      `/pacientes/${fakeId}/escalas/${fakeId}/editar`,
      '/plantoes/novo',
      `/plantoes/${fakeId}/pagar`,
      `/profissionais/${fakeId}`,
      '/configuracoes/contatos-externos',
      '/configuracoes/acessos-externos',
    ]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/(?:painel|perfil\/completar)$/);
    }

    await page.goto('/financeiro/familia');
    await expect(page).toHaveURL(/\/financeiro\/profissional$/);
    expect(forbiddenResponses).toEqual([]);
  } finally {
    await professional.remove();
  }
});

test('assistente nao acessa plantoes, avaliacoes nem financeiro de plantonista', async ({
  page,
}) => {
  const assistant = await createLocalTestUser('assistente');

  try {
    const accessToken = await loginLocalTestUser(assistant);
    const response = await fetch(`${localApiUrl}/plantoes`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(response.status).toBe(403);

    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill(assistant.email);
    await page.getByLabel('Senha', { exact: true }).fill(assistant.password);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/perfil\/completar$/);

    for (const route of [
      '/plantoes',
      `/plantoes/${fakeId}`,
      `/plantoes/${fakeId}/checkin`,
      `/plantoes/${fakeId}/checkout`,
      `/plantoes/${fakeId}/prontuario`,
      `/plantoes/${fakeId}/avaliar`,
      '/avaliacoes',
      '/financeiro',
      '/financeiro/profissional',
    ]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/(?:painel|perfil\/completar)$/);
    }
  } finally {
    await assistant.remove();
  }
});

test('RLS nao revela demanda aberta nem pessoa assistida a um assistente', async () => {
  const family = await createLocalTestUser('familia');
  const assistant = await createLocalTestUser('assistente');

  try {
    const patientId = await seedLocalFamilySearchData(family);
    const familyToken = await loginLocalTestUser(family);
    const start = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const created = await localBackendPost<{ data: { id: string } }>('/plantoes', familyToken, {
      pacienteId: patientId,
      tipoSolicitacao: 'demanda_aberta',
      modoEscala: 'livre',
      inicio: start.toISOString(),
      fim: new Date(start.getTime() + 8 * 60 * 60 * 1000).toISOString(),
      valorBruto: 280,
      aceitarRiscoTrabalhista: false,
    });

    const { anonKey, supabaseUrl } = localTestServices();
    const assistantClient = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const login = await assistantClient.auth.signInWithPassword({
      email: assistant.email,
      password: assistant.password,
    });
    expect(login.error).toBeNull();

    const shifts = await assistantClient
      .from('plantoes')
      .select('id,pacientes(nome_completo)')
      .eq('id', created.data.id);
    expect(shifts.error).toBeNull();
    expect(shifts.data).toEqual([]);

    const names = await assistantClient.rpc('nomes_pacientes_plantoes_visiveis', {
      p_plantao_ids: [created.data.id],
    });
    expect(names.error).toBeNull();
    expect(names.data).toEqual([]);
  } finally {
    await family.remove();
    await assistant.remove();
  }
});
