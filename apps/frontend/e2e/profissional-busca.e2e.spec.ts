import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import {
  createLocalTestUser,
  localApiUrl,
  localBackendPost,
  localTestCpf,
  localTestServices,
  loginLocalTestUser,
  seedLocalCaregiverReadyData,
  seedLocalFamilySearchData,
  setLocalProfessionalCoordinates,
  uploadLocalProfessionalMedia,
} from './test-user';

async function getLocalProfessionalProfile(accessToken: string) {
  const response = await fetch(`${localApiUrl}/perfil`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) throw new Error(`Falha ao buscar perfil profissional: ${response.status}`);
  const body = (await response.json()) as { data: Record<string, unknown> };
  return body.data;
}

async function mockLocalCep(page: Page) {
  await page.route('**/api/v1/perfil/cep/*', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          cep: '30140071',
          logradouro: 'Avenida Afonso Pena',
          bairro: 'Funcionarios',
          cidade: 'Belo Horizonte',
          uf: 'MG',
        },
      }),
    });
  });
}

async function continueForm(page: Page) {
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
}

async function expectNoHorizontalOverflow(page: Page) {
  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
}

test('profissional conclui o cadastro e aparece na busca da familia', async ({ page }) => {
  test.setTimeout(120_000);
  const professional = await createLocalTestUser('cuidador');
  const family = await createLocalTestUser('familia');
  const admin = await createLocalTestUser('admin');
  let removeMedia: (() => Promise<void>) | undefined;
  await mockLocalCep(page);

  try {
    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill(professional.email);
    await page.getByLabel('Senha', { exact: true }).fill(professional.password);
    const loginResponse = page.waitForResponse(
      (response) => response.url().endsWith('/api/v1/auth/login') && response.status() === 200,
    );
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    const loginBody = (await (await loginResponse).json()) as {
      data: { accessToken: string };
    };
    const accessToken = loginBody.data.accessToken;
    const forbiddenQueue = await page.request.get(`${localApiUrl}/perfil/verificacoes`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(forbiddenQueue.status()).toBe(403);

    await expect(page).toHaveURL(/\/perfil\/completar$/);
    await expect(page.getByText('Etapa 1 de 5: Atuacao profissional')).toBeVisible();
    await expect(page.getByText('Cuidador(a)', { exact: true })).toBeVisible();
    await continueForm(page);

    await page.getByLabel('Nome completo', { exact: true }).fill('Cuidador Busca E2E');
    await page.getByLabel('CPF', { exact: true }).fill(localTestCpf(40_000));
    await page.getByLabel('RG', { exact: true }).fill('MG9988776');
    await page.getByLabel('Data de nascimento', { exact: true }).fill('1988-09-12');
    await page.getByLabel('Telefone', { exact: true }).fill('31966660000');
    await continueForm(page);

    await page.getByLabel('CEP', { exact: true }).fill('30140071');
    await expect(page.getByLabel('Logradouro', { exact: true })).toHaveValue('Avenida Afonso Pena');
    await page.getByLabel('Numero', { exact: true }).fill('1200');
    await continueForm(page);

    await page
      .getByLabel('Formacao profissional', { exact: true })
      .fill('Curso profissional de cuidador de pessoas idosas.');
    await page.getByLabel('Tempo de experiencia (anos)', { exact: true }).fill('8');
    await page
      .getByLabel('Experiencia profissional', { exact: true })
      .fill('Experiencia em cuidado domiciliar, mobilidade e acompanhamento de rotinas diarias.');
    await page
      .getByLabel('Instituicoes ou pessoas para as quais ja trabalhou', { exact: true })
      .fill('Residencia Assistida Local');
    await page
      .getByLabel('Casos clinicos e necessidades com que possui experiencia', { exact: true })
      .fill('Alzheimer, mobilidade reduzida');
    await page.getByLabel('Cursos realizados', { exact: true }).fill('Primeiros socorros');
    await page.getByLabel('Nome da referencia', { exact: true }).fill('Referencia Profissional');
    await page.getByLabel('Vinculo profissional', { exact: true }).first().fill('Supervisora');
    await page.getByLabel('Telefone', { exact: true }).first().fill('31955550000');
    await continueForm(page);

    await page
      .getByLabel('Descricao do perfil profissional', { exact: true })
      .fill(
        'Cuidador dedicado ao atendimento humanizado de pessoas idosas, com experiencia em mobilidade, companhia, higiene e organizacao segura da rotina familiar.',
      );
    await page
      .getByLabel('Como voce trabalha', { exact: true })
      .fill(
        'Organizo o cuidado com comunicacao clara, registro da rotina e respeito aos limites definidos pela familia.',
      );
    await page.getByLabel('Valor por hora', { exact: true }).fill('35');
    await page.getByLabel('Raio de atuacao (km)', { exact: true }).fill('50');
    await page.getByLabel('Segunda', { exact: true }).check();
    // O geocodificador pode levar ate 8s; aguarde a resposta antes de validar a tela.
    const savedProfile = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/v1/perfil/profissional') &&
        response.request().method() === 'POST',
      { timeout: 20_000 },
    );
    await page.getByRole('button', { name: 'Salvar dados', exact: true }).click();
    expect((await savedProfile).status()).toBe(200);

    await expect(page.getByRole('heading', { name: 'Confirme sua identidade' })).toBeVisible();
    await expect(page.getByText(/5 pendência\(s\) para liberar o perfil/)).toBeVisible();
    await expectNoHorizontalOverflow(page);

    removeMedia = await uploadLocalProfessionalMedia(accessToken);
    await setLocalProfessionalCoordinates(professional.id);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Confirme sua identidade' })).toBeVisible();
    await expect(page.getByText('Em análise', { exact: true })).toHaveCount(3);
    await expect(
      page.getByRole('link', { name: 'Finalizar cadastro', exact: true }),
    ).not.toBeVisible();

    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    await page.getByLabel('Email', { exact: true }).fill(admin.email);
    await page.getByLabel('Senha', { exact: true }).fill(admin.password);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/(?:painel|perfil\/completar)$/);
    await page.goto('/administracao/verificacoes');
    await expect(page.getByRole('heading', { name: 'Verificação profissional' })).toBeVisible();
    const approveButtons = page.getByRole('button', { name: 'Aprovar', exact: true });
    await expect(approveButtons).toHaveCount(3);
    for (const remaining of [2, 1, 0]) {
      await approveButtons.first().click();
      await expect(approveButtons).toHaveCount(remaining);
    }

    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    await page.getByLabel('Email', { exact: true }).fill(professional.email);
    await page.getByLabel('Senha', { exact: true }).fill(professional.password);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/painel$/);
    await page.goto('/perfil/completar');
    await page.getByRole('button', { name: 'Verificação e documentos', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Perfil profissional verificado' }),
    ).toBeVisible();
    await expect(page.getByText('Todos os documentos obrigatórios foram aprovados.')).toBeVisible();
    await page.getByRole('link', { name: 'Finalizar cadastro', exact: true }).click();
    await expect(page).toHaveURL(/\/painel$/);

    await seedLocalFamilySearchData(family);
    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    await page.getByLabel('Email', { exact: true }).fill(family.email);
    await page.getByLabel('Senha', { exact: true }).fill(family.password);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/painel$/);
    await page.goto('/buscar');

    const result = page.getByRole('article').filter({ hasText: 'Cuidador Busca E2E' });
    await expect(result).toBeVisible();
    await expect(result.getByText('Cuidador(a)', { exact: true })).toBeVisible();
    await expect(result.getByText('R$ 35.00/hora', { exact: true })).toBeVisible();
    await expect(page.getByText(/profissional\(is\) encontrado\(s\)/)).toBeVisible();
    await expectNoHorizontalOverflow(page);

    const accessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(
      accessibility.violations.filter(({ impact }) =>
        ['serious', 'critical'].includes(impact ?? ''),
      ),
    ).toEqual([]);
  } finally {
    if (removeMedia) await removeMedia();
    await professional.remove();
    await family.remove();
    await admin.remove();
  }
});

test('edicao operacional preserva a verificacao e a permissao para aceitar plantoes', async () => {
  const professional = await createLocalTestUser('cuidador');
  const cleanupMedia = await seedLocalCaregiverReadyData(professional);

  try {
    const accessToken = await loginLocalTestUser(professional);
    const profile = await getLocalProfessionalProfile(accessToken);
    const updated = await localBackendPost<{ data: { perfilCompleto: boolean; bio: string } }>(
      '/perfil/profissional',
      accessToken,
      {
        ...profile,
        bio: 'Biografia operacional atualizada sem alterar qualquer dado documental previamente aprovado pela equipe administrativa.',
      },
    );
    expect(updated.data.perfilCompleto).toBe(true);

    const freshToken = await loginLocalTestUser(professional);
    const authResponse = await fetch(`${localApiUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${freshToken}` },
    });
    expect(authResponse.status).toBe(200);
    const authBody = (await authResponse.json()) as {
      data: { perfilCompleto: boolean };
    };
    expect(authBody.data.perfilCompleto).toBe(true);

    const { client } = localTestServices();
    const user = await client
      .from('usuarios')
      .select('perfil_completo')
      .eq('id', professional.id)
      .single<{ perfil_completo: boolean }>();
    expect(user.error).toBeNull();
    expect(user.data?.perfil_completo).toBe(true);
  } finally {
    await cleanupMedia();
    await professional.remove();
  }
});

test('alteracao de identidade reabre somente os documentos relacionados', async () => {
  const professional = await createLocalTestUser('cuidador');
  const cleanupMedia = await seedLocalCaregiverReadyData(professional);

  try {
    const accessToken = await loginLocalTestUser(professional);
    const profile = await getLocalProfessionalProfile(accessToken);
    const updated = await localBackendPost<{ data: { perfilCompleto: boolean } }>(
      '/perfil/profissional',
      accessToken,
      { ...profile, rg: 'MG12345678' },
    );
    expect(updated.data.perfilCompleto).toBe(false);

    const { client } = localTestServices();
    const [user, documents] = await Promise.all([
      client
        .from('usuarios')
        .select('perfil_completo')
        .eq('id', professional.id)
        .single<{ perfil_completo: boolean }>(),
      client
        .from('documentos_profissional')
        .select('tipo,status')
        .eq('usuario_id', professional.id)
        .returns<Array<{ tipo: string; status: string }>>(),
    ]);
    expect(user.error).toBeNull();
    expect(documents.error).toBeNull();
    expect(user.data?.perfil_completo).toBe(false);
    expect(documents.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ tipo: 'identificacao_frente', status: 'em_analise' }),
        expect.objectContaining({ tipo: 'identificacao_verso', status: 'em_analise' }),
        expect.objectContaining({ tipo: 'comprovante_endereco', status: 'aprovado' }),
      ]),
    );
  } finally {
    await cleanupMedia();
    await professional.remove();
  }
});
