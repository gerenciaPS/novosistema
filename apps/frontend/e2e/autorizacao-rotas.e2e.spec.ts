import { expect, test } from '@playwright/test';

import { createLocalTestUser } from './test-user';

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
