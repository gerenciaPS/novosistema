import { expect, test } from '@playwright/test';

import {
  createLocalFamilyTestUser,
  localFrontendOrigin,
  seedLocalFamilySearchData,
} from './test-user';

test('familia salva notificacoes e gerencia contatos e acesso temporario', async ({
  browser,
  page,
}) => {
  test.setTimeout(90_000);
  const user = await createLocalFamilyTestUser();
  const patientId = await seedLocalFamilySearchData(user);
  const externalContext = await browser.newContext({ baseURL: localFrontendOrigin });

  try {
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill(user.email);
    await page.getByLabel('Senha', { exact: true }).fill(user.password);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/painel$/);

    await page.goto('/configuracoes/notificacoes');
    await expect(page.getByRole('heading', { name: 'Preferencias de notificacao' })).toBeVisible();
    await page.getByLabel('email', { exact: true }).check();
    await page.getByLabel('Resumo diário por email').check();
    await page.getByLabel('Horário do resumo').selectOption('9');
    const savePreferences = page.waitForResponse(
      (response) =>
        response.url().endsWith('/preferencias-notificacao') &&
        response.request().method() === 'PUT',
    );
    await page.getByRole('button', { name: 'Salvar preferencias' }).click();
    expect((await savePreferences).status()).toBe(200);

    await page.reload();
    await expect(page.getByLabel('email', { exact: true })).toBeChecked();
    await expect(page.getByLabel('Resumo diário por email')).toBeChecked();
    await expect(page.getByLabel('Horário do resumo')).toHaveValue('9');

    await page.goto('/configuracoes/contatos-externos');
    await page.getByLabel('Nome').fill('Contato Externo E2E');
    await page.getByLabel('Telefone com DDD').fill('+5531999991234');
    await page.getByLabel('Parentesco').fill('Irmã');
    await page.getByRole('button', { name: 'Adicionar contato' }).click();
    await expect(page.getByRole('heading', { name: 'Contato Externo E2E' })).toBeVisible();
    await page.getByRole('button', { name: 'Excluir Contato Externo E2E' }).click();
    await expect(page.getByRole('heading', { name: 'Contato Externo E2E' })).toHaveCount(0);

    await page.goto('/configuracoes/acessos-externos');
    await page.getByLabel('Cliente assistido').selectOption(patientId);
    await page.getByLabel('Nome do profissional').fill('Fisioterapeuta E2E');
    await page.getByLabel('Email').fill('fisioterapeuta.e2e@example.test');
    await page.getByLabel('Especialidade').fill('Fisioterapia');
    await page.getByLabel('Permissao').selectOption('leitura');
    await page.getByRole('button', { name: 'Criar convite temporario' }).click();

    const invite = page.getByRole('heading', { name: 'Credenciais criadas — copie agora' }).locator('..');
    await expect(invite).toBeVisible();
    const linkText =
      (await invite.locator('p').filter({ hasText: 'Link:' }).textContent()) ?? '';
    const passwordText =
      (await invite.locator('p').filter({ hasText: 'Senha temporaria:' }).textContent()) ?? '';
    const link = linkText.replace(/^Link:\s*/, '').trim();
    const temporaryPassword = passwordText.replace(/^Senha temporaria:\s*/, '').trim();
    expect(link).toContain('/acesso-externo?token=');
    expect(temporaryPassword).toBeTruthy();

    const externalPage = await externalContext.newPage();
    await externalPage.goto(link!);
    await externalPage.getByLabel('Senha temporaria').fill('SenhaErrada2026');
    await externalPage.getByRole('button', { name: 'Abrir prontuario' }).click();
    await expect(externalPage.getByRole('alert')).toContainText('Link, senha ou prazo');

    await externalPage.getByLabel('Senha temporaria').fill(temporaryPassword!);
    await externalPage.getByRole('button', { name: 'Abrir prontuario' }).click();
    await expect(
      externalPage.getByRole('heading', { name: 'Pessoa Assistida Busca E2E' }),
    ).toBeVisible();
    await expect(externalPage.getByText('Permissao: leitura')).toBeVisible();

    await page.getByRole('button', { name: 'Revogar' }).click();
    await expect(page.getByText(/revogado$/)).toBeVisible();

    await externalPage.reload();
    await externalPage.getByLabel('Senha temporaria').fill(temporaryPassword!);
    await externalPage.getByRole('button', { name: 'Abrir prontuario' }).click();
    await expect(externalPage.getByRole('alert')).toContainText('Link, senha ou prazo');
  } finally {
    await externalContext.close();
    await user.remove();
  }
});
