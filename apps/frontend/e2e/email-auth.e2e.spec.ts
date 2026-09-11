import { expect, test, type Page } from '@playwright/test';

import { authLink, waitForMail } from './mailpit';
import { localTestServices, removeLocalTestUserById } from './test-user';

async function login(page: Page, email: string, password: string) {
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/\/perfil\/completar$/);
}

test('confirma email real e redefine a senha pelo link recebido', async ({ page }) => {
  test.setTimeout(90_000);
  const email = `e2e.email.${Date.now()}@example.test`;
  const originalPassword = 'Teste#Email2026';
  const newPassword = 'Nova#Senha2026';
  const messageIds: string[] = [];
  let userId: string | undefined;

  try {
    await page.goto('/registro');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Senha', { exact: true }).fill(originalPassword);
    await page.getByLabel(/Li e aceito os termos/).check();
    const registration = page.waitForResponse(
      (response) =>
        response.url().endsWith('/auth/registrar') && response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Criar conta', exact: true }).click();
    const registrationResponse = await registration;
    expect(registrationResponse.status()).toBe(201);
    const registrationBody = (await registrationResponse.json()) as {
      data: { usuarioId: string };
    };
    userId = registrationBody.data.usuarioId;

    await expect(page.getByRole('heading', { name: 'Verifique seu email' })).toBeVisible();
    const confirmation = await waitForMail(email);
    messageIds.push(confirmation.ID);
    await page.goto(await authLink(confirmation.ID, '/verificar-email'));
    await expect(page.getByRole('heading', { name: 'Email confirmado' })).toBeVisible();
    await expect(page).not.toHaveURL(/access_token|refresh_token/);

    await page.getByRole('link', { name: 'Entrar na conta', exact: true }).click();
    await login(page, email, originalPassword);
    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.getByRole('link', { name: 'Esqueci minha senha', exact: true }).click();
    await expect(page).toHaveURL(/\/esqueci-senha$/);
    await expect(page.getByRole('heading', { name: 'Recuperar senha' })).toBeVisible();
    const recoveryEmail = page.getByLabel('Email', { exact: true });
    await recoveryEmail.fill(email);
    await expect(recoveryEmail).toHaveValue(email);
    await page.getByRole('button', { name: 'Enviar link', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('voce recebera as instrucoes');

    const recovery = await waitForMail(email, messageIds);
    messageIds.push(recovery.ID);
    await page.goto(await authLink(recovery.ID, '/redefinir-senha'));
    await page.getByLabel('Nova senha', { exact: true }).fill(newPassword);
    await page.getByLabel('Confirmar nova senha', { exact: true }).fill(newPassword);
    await page.getByRole('button', { name: 'Atualizar senha', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Senha atualizada' })).toBeVisible();
    await expect(page).not.toHaveURL(/access_token|refresh_token/);

    await page.getByRole('link', { name: 'Entrar com a nova senha', exact: true }).click();
    await login(page, email, newPassword);
  } finally {
    if (!userId) {
      const { client } = localTestServices();
      const { data } = await client.auth.admin.listUsers({ page: 1, perPage: 1000 });
      userId = data.users.find((user) => user.email === email)?.id;
    }
    if (userId) await removeLocalTestUserById(userId);
  }
});
