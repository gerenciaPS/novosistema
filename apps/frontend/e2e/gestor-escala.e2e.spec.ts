import { expect, test, type BrowserContext, type Page } from '@playwright/test';

import { authLink, waitForMail } from './mailpit';
import {
  createLocalTestUser,
  localFrontendOrigin,
  localTestServices,
  removeLocalTestUserById,
  seedLocalFamilySearchData,
} from './test-user';

async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

test('administrador convida gestor e familia controla o vinculo', async ({ browser, page }, testInfo) => {
  test.setTimeout(120_000);
  const admin = await createLocalTestUser('admin');
  const family = await createLocalTestUser('familia');
  const managerEmail = `e2e.gestor.${Date.now()}@example.test`;
  const managerPassword = 'Gestor#E2E2026';
  let managerId: string | undefined;
  let managerContext: BrowserContext | undefined;
  let familyContext: BrowserContext | undefined;

  try {
    const { client } = localTestServices();
    const { error: adminProfileError } = await client
      .from('usuarios')
      .update({ perfil_completo: true })
      .eq('id', admin.id);
    if (adminProfileError) throw adminProfileError;
    await seedLocalFamilySearchData(family);

    await login(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/painel$/);
    await page.goto('/administracao/gestores');
    await expect(page.getByRole('heading', { name: 'Gestores de escala' })).toBeVisible();

    await page.getByLabel('Nome completo').fill('Gestora Escala E2E');
    await page.getByLabel('Email', { exact: true }).fill(managerEmail);
    const invitationResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/gestao-escalas/gestores/convidar') &&
        response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Enviar convite' }).click();
    const invitation = await invitationResponse;
    expect(invitation.status()).toBe(201);
    managerId = ((await invitation.json()) as { data: { usuarioId: string } }).data.usuarioId;
    await expect(page.getByText('Convite criado. O gestor recebera')).toBeVisible();

    await page.getByLabel('Email do gestor').fill(managerEmail);
    await page.getByLabel('Email da família').fill(family.email);
    await page.getByRole('button', { name: 'Criar vínculo' }).click();
    await expect(page.getByText(/Gestora Escala E2E.*Familia Busca E2E/)).toBeVisible();

    const resetMail = await waitForMail(managerEmail);
    managerContext = await browser.newContext({ baseURL: localFrontendOrigin });
    const managerPage = await managerContext.newPage();
    await managerPage.goto(await authLink(resetMail.ID, '/redefinir-senha'));
    await managerPage.getByLabel('Nova senha', { exact: true }).fill(managerPassword);
    await managerPage
      .getByLabel('Confirmar nova senha', { exact: true })
      .fill(managerPassword);
    await managerPage.getByRole('button', { name: 'Atualizar senha' }).click();
    await expect(managerPage.getByRole('heading', { name: 'Senha atualizada' })).toBeVisible();

    await managerPage.getByRole('link', { name: 'Entrar com a nova senha' }).click();
    await managerPage.getByLabel('Email', { exact: true }).fill(managerEmail);
    await managerPage.getByLabel('Senha', { exact: true }).fill(managerPassword);
    await managerPage.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(managerPage).toHaveURL(/\/painel$/);
    await managerPage.goto('/gestao-escalas');
    await expect(managerPage.getByRole('heading', { name: 'Presença Saúde' })).toBeVisible();
    await expect(managerPage.getByLabel('Filtrar por Familia Busca E2E')).toBeVisible();

    await managerPage.getByRole('button', { name: 'Exportar', exact: true }).click();
    await expect(managerPage.getByRole('dialog', { name: 'Exportar escala' })).toBeVisible();
    const pdfDownload = managerPage.waitForEvent('download');
    await managerPage.getByRole('button', { name: 'Baixar PDF' }).click();
    const pdf = await pdfDownload;
    expect(pdf.suggestedFilename()).toMatch(/^escala-home-care-\d{4}-\d{2}-\d{2}\.pdf$/);
    await pdf.saveAs(testInfo.outputPath('escala-home-care.pdf'));
    await managerPage.getByRole('button', { name: 'Fechar exportação' }).click();

    familyContext = await browser.newContext({ baseURL: localFrontendOrigin });
    const familyPage = await familyContext.newPage();
    await login(familyPage, family.email, family.password);
    await expect(familyPage).toHaveURL(/\/painel$/);
    await familyPage.goto('/compartilhamento-gestor');
    await expect(familyPage.getByRole('heading', { name: 'Gestora Escala E2E' })).toBeVisible();
    const contactPermission = familyPage.getByRole('checkbox').first();
    await expect(contactPermission).not.toBeChecked();
    const shareResponse = familyPage.waitForResponse(
      (response) =>
        response.url().includes('/gestao-escalas/vinculos/') &&
        response.url().endsWith('/compartilhamento') &&
        response.request().method() === 'PATCH',
    );
    await contactPermission.click();
    expect((await shareResponse).status()).toBe(200);
    await expect(contactPermission).toBeChecked();

    await familyPage.getByRole('button', { name: 'Revogar vínculo' }).click();
    await expect(familyPage.getByRole('heading', { name: 'Gestora Escala E2E' })).toHaveCount(0);

    await managerPage.reload();
    await expect(managerPage.getByLabel('Filtrar por Familia Busca E2E')).toHaveCount(0);
  } finally {
    await managerContext?.close();
    await familyContext?.close();
    if (managerId) await removeLocalTestUserById(managerId);
    await family.remove();
    await admin.remove();
  }
});
