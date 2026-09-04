import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { createLocalFamilyTestUser } from './test-user';

async function expectNoHorizontalOverflow(page: Page) {
  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
}

async function expectNoSeriousAccessibilityViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const serious = results.violations.filter(({ impact }) =>
    ['serious', 'critical'].includes(impact ?? ''),
  );
  expect(serious).toEqual([]);
}

test('protege rotas e apresenta erros de login sem expor detalhes', async ({ page }) => {
  await page.goto('/pacientes');
  await expect(page).toHaveURL(/\/login$/);

  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Informe um email valido');

  await page.getByLabel('Email', { exact: true }).fill('inexistente.e2e@example.test');
  await page.getByLabel('Senha', { exact: true }).fill('Senha#Invalida2026');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Email ou senha incorretos.');
  await expectNoSeriousAccessibilityViolations(page);
});

for (const viewport of [
  { name: 'iPhone SE', width: 375, height: 667 },
  { name: 'Pixel', width: 412, height: 915 },
]) {
  test(`login permanece utilizavel em ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.getByRole('button', { name: 'Tema escuro' }).click();
    await expect(page.getByRole('button', { name: 'Tema escuro' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expectNoHorizontalOverflow(page);
  });
}

test('familia entra, valida onboarding e encerra a sessao', async ({ page }) => {
  const user = await createLocalFamilyTestUser();

  try {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill(user.email);
    await page.getByLabel('Senha', { exact: true }).fill(user.password);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();

    await expect(page).toHaveURL(/\/perfil\/completar$/);
    await expect(page.getByRole('heading', { name: 'Complete seu perfil' })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.getByText('Informe o nome completo', { exact: true })).toBeVisible();
    await expect(page.getByText('Informe um CPF valido', { exact: true })).toBeVisible();
    await expectNoSeriousAccessibilityViolations(page);

    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/painel');
    await expect(page).toHaveURL(/\/login$/);
  } finally {
    await user.remove();
  }
});
