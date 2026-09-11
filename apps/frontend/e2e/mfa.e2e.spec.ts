import { expect, test, type Page } from '@playwright/test';
import { createHmac } from 'node:crypto';

import { createLocalFamilyTestUser } from './test-user';

const base32Alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function decodeBase32(value: string) {
  const bits = [...value.replace(/=+$/g, '').toUpperCase()]
    .map((character) => base32Alphabet.indexOf(character).toString(2).padStart(5, '0'))
    .join('');
  const bytes = bits.match(/.{8}/g)?.map((byte) => Number.parseInt(byte, 2)) ?? [];
  return Buffer.from(bytes);
}

function totp(secret: string, now = Date.now()) {
  const counter = BigInt(Math.floor(now / 30_000));
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(counter);
  const digest = createHmac('sha1', decodeBase32(secret)).update(counterBuffer).digest();
  const offset = digest[digest.length - 1]! & 0x0f;
  const number =
    (((digest[offset]! & 0x7f) << 24) |
      ((digest[offset + 1]! & 0xff) << 16) |
      ((digest[offset + 2]! & 0xff) << 8) |
      (digest[offset + 3]! & 0xff)) %
    1_000_000;
  return String(number).padStart(6, '0');
}

async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

async function waitForNextTotpWindow() {
  const elapsed = Date.now() % 30_000;
  await new Promise((resolve) => setTimeout(resolve, 30_500 - elapsed));
}

test('ativa MFA, exige TOTP no login e recupera a conta com codigo reserva', async ({ page }) => {
  test.setTimeout(120_000);
  const user = await createLocalFamilyTestUser();

  try {
    await login(page, user.email, user.password);
    await expect(page).toHaveURL(/\/perfil\/completar$/);

    await page.goto('/seguranca/mfa');
    await page.getByRole('button', { name: 'Configurar autenticador' }).click();
    const secret = (await page.locator('code').textContent())?.trim();
    expect(secret).toBeTruthy();

    await page.getByLabel('Codigo de 6 digitos').fill(totp(secret!));
    await page.getByRole('button', { name: 'Ativar MFA' }).click();
    await expect(page.getByRole('heading', { name: 'Salve seus codigos de recuperacao' })).toBeVisible();
    const recoveryCode = (await page.locator('ol li').first().textContent())?.trim();
    expect(recoveryCode).toMatch(/^[A-Z2-9]{4}(?:-[A-Z2-9]{4}){2}$/);

    await page.getByRole('button', { name: 'Concluir' }).click();
    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);

    await waitForNextTotpWindow();
    await login(page, user.email, user.password);
    await expect(page).toHaveURL(/\/mfa$/);
    await page.getByLabel('Codigo de 6 digitos').fill(totp(secret!));
    await page.getByRole('button', { name: 'Confirmar codigo' }).click();
    await expect(page).toHaveURL(/\/perfil\/completar$/);

    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    await login(page, user.email, user.password);
    await expect(page).toHaveURL(/\/mfa$/);
    await page.getByRole('button', { name: 'Recuperacao' }).click();
    await page.getByLabel('Codigo de recuperacao').fill(recoveryCode!);
    await page.getByRole('button', { name: 'Recuperar acesso' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText('MFA removido. Entre novamente')).toBeVisible();

    await page.getByLabel('Email', { exact: true }).fill(user.email);
    await page.getByLabel('Senha', { exact: true }).fill(user.password);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/perfil\/completar$/);
  } finally {
    await user.remove();
  }
});
