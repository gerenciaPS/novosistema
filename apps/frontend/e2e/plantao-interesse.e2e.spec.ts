import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import {
  createLocalTestUser,
  seedLocalCaregiverReadyData,
  seedLocalFamilySearchData,
} from './test-user';

async function login(page: Page, user: { email: string; password: string }) {
  await page.getByLabel('Email', { exact: true }).fill(user.email);
  await page.getByLabel('Senha', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/\/painel$/);
}

async function switchAccount(page: Page, user: { email: string; password: string }) {
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await login(page, user);
}

test('familia cria demanda, cuidador manifesta interesse e e selecionado', async ({ page }) => {
  test.setTimeout(120_000);
  const family = await createLocalTestUser('familia');
  const professional = await createLocalTestUser('cuidador');
  let removeMedia: (() => Promise<void>) | undefined;

  try {
    await seedLocalFamilySearchData(family);
    removeMedia = await seedLocalCaregiverReadyData(professional);

    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto('/login');
    await login(page, family);
    await page.goto('/plantoes/novo');

    await page
      .getByRole('combobox', { name: 'Pessoa assistida', exact: true })
      .selectOption({ label: 'Pessoa Assistida Busca E2E' });
    await page.getByLabel('Inicio', { exact: true }).fill('2030-06-03T10:00');
    await page.getByLabel('Fim', { exact: true }).fill('2030-06-03T18:00');
    await page.getByLabel('Valor bruto', { exact: true }).fill('280');
    await page.getByRole('button', { name: 'Criar plantao', exact: true }).click();

    await expect(page).toHaveURL(/\/plantoes\/[0-9a-f-]{36}$/);
    const plantaoUrl = page.url();
    await expect(page.getByText('Vago · Demanda aberta', { exact: true })).toBeVisible();
    await expect(page.getByText('Ainda sem profissional confirmado.')).toBeVisible();

    await switchAccount(page, professional);
    await page.goto('/plantoes');
    const openDemand = page
      .getByRole('article')
      .filter({ hasText: 'Demanda aberta' })
      .filter({ hasText: 'R$ 280,00' });
    await expect(openDemand).toBeVisible();
    await expect(openDemand.getByText('Pessoa Assistida Busca E2E', { exact: true })).toBeVisible();
    await openDemand.getByRole('link', { name: 'Ver plantao', exact: true }).click();
    await page
      .getByPlaceholder('Mensagem opcional para a familia')
      .fill('Tenho experiencia com mobilidade e disponibilidade para este horario.');
    await page.getByRole('button', { name: 'Tenho interesse', exact: true }).click();
    await expect(
      page.getByText('Interesse manifestado · Demanda aberta', { exact: true }),
    ).toBeVisible();

    await switchAccount(page, family);
    await page.goto(plantaoUrl);
    const interested = page.getByRole('article').filter({ hasText: 'Cuidador Plantao E2E' });
    await expect(interested).toBeVisible();
    await expect(interested.getByText(/experiencia com mobilidade/i)).toBeVisible();
    await interested.getByRole('button', { name: 'Selecionar', exact: true }).click();

    await expect(page.getByText('Agendado · Demanda aberta', { exact: true })).toBeVisible();
    await expect(page.getByText('Cuidador Plantao E2E', { exact: true }).first()).toBeVisible();
    const accessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(
      accessibility.violations.filter(({ impact }) =>
        ['serious', 'critical'].includes(impact ?? ''),
      ),
    ).toEqual([]);
  } finally {
    if (removeMedia) await removeMedia();
    await family.remove();
    await professional.remove();
  }
});
