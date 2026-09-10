import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { createLocalFamilyTestUser, seedLocalFamilySearchData } from './test-user';

test('calendario mensal possui grade semantica e contraste acessivel', async ({ page }) => {
  const user = await createLocalFamilyTestUser();

  try {
    const pacienteId = await seedLocalFamilySearchData(user);
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill(user.email);
    await page.getByLabel('Senha', { exact: true }).fill(user.password);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/painel$/);

    await page.goto(`/pacientes/${pacienteId}/calendario?visao=mes&data=2026-09-09`);
    const grid = page.getByRole('grid', { name: 'setembro 2026' });
    await expect(grid).toBeVisible();
    await expect(grid.getByRole('columnheader')).toHaveCount(7);
    await expect(grid.getByRole('gridcell')).toHaveCount(35);

    const accessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = accessibility.violations.filter(({ impact }) =>
      ['serious', 'critical'].includes(impact ?? ''),
    );
    expect(serious).toEqual([]);
  } finally {
    await user.remove();
  }
});
