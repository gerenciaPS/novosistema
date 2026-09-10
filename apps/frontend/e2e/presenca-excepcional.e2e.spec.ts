import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import {
  getLocalExceptionalPresenceState,
  removeLocalPlantaoFixture,
  removeLocalPresenceMedia,
  seedLocalScheduledPlantao,
} from './plantao-fixture';
import {
  createLocalTestUser,
  localFrontendOrigin,
  seedLocalCaregiverReadyData,
  seedLocalFamilySearchData,
} from './test-user';

const LOCAL_COORDINATES = { latitude: -19.9321, longitude: -43.9381 };

async function installLiveCameraSimulation(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: async () => {
          const canvas = document.createElement('canvas');
          canvas.width = 640;
          canvas.height = 480;
          const context = canvas.getContext('2d');
          if (context) {
            context.fillStyle = '#2563eb';
            context.fillRect(0, 0, canvas.width, canvas.height);
          }
          return canvas.captureStream(5);
        },
      },
    });
  });
}

async function login(page: Page, user: { email: string; password: string }) {
  await page.goto('/login');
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

async function requestExceptionalCheckin(page: Page, plantaoId: string, motive: string) {
  await page.goto(`/plantoes/${plantaoId}`);
  await page.getByRole('link', { name: 'Fazer check-in', exact: true }).click();
  await page.getByRole('button', { name: 'Ativar camera', exact: true }).click();
  const video = page.locator('video');
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate((element) => element.videoWidth)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Tirar foto', exact: true }).click();
  await page.getByRole('button', { name: 'Obter localizacao', exact: true }).click();
  await expect(page.getByText(/Localizacao capturada com precisao/i)).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar check-in', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Solicitar check-in excepcional' })).toBeVisible();
  await page.getByLabel('Motivo da excecao', { exact: true }).fill(motive);
  await page.getByRole('button', { name: 'Enviar para aprovacao da familia', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/plantoes/${plantaoId}$`));
}

test('familia aprova ou recusa check-in excepcional fora da janela', async ({ context, page }) => {
  test.setTimeout(120_000);
  const family = await createLocalTestUser('familia');
  const professional = await createLocalTestUser('cuidador');
  let removeProfileMedia: (() => Promise<void>) | undefined;
  const plantaoIds: string[] = [];

  try {
    await seedLocalFamilySearchData(family);
    removeProfileMedia = await seedLocalCaregiverReadyData(professional);
    const approvedId = await seedLocalScheduledPlantao(family, professional, false, 33);
    const refusedId = await seedLocalScheduledPlantao(family, professional, false, 34);
    plantaoIds.push(approvedId, refusedId);

    await context.grantPermissions(['geolocation'], { origin: localFrontendOrigin });
    await context.setGeolocation({ ...LOCAL_COORDINATES, accuracy: 8 });
    await installLiveCameraSimulation(page);
    await page.setViewportSize({ width: 412, height: 915 });
    await login(page, professional);

    const approvedMotive = 'O horario foi alterado pela familia apos a confirmacao da agenda.';
    await requestExceptionalCheckin(page, approvedId, approvedMotive);
    await switchAccount(page, family);
    await page.goto(`/plantoes/${approvedId}`);
    const approvedRequest = page.getByRole('article').filter({ hasText: approvedMotive });
    await expect(
      approvedRequest.getByText('Check-in fora da janela', { exact: true }),
    ).toBeVisible();
    await approvedRequest.getByRole('button', { name: 'Aprovar', exact: true }).click();
    await expect(page.getByText('Em andamento · Demanda aberta', { exact: true })).toBeVisible();
    expect(await getLocalExceptionalPresenceState(approvedId)).toEqual({
      plantaoStatus: 'em_andamento',
      requests: [{ tipo: 'checkin', status: 'aprovada' }],
      eventTypes: ['checkin_excepcional'],
    });

    await switchAccount(page, professional);
    const refusedMotive = 'Cheguei ao local em horario diferente por solicitacao da familia.';
    await requestExceptionalCheckin(page, refusedId, refusedMotive);
    await switchAccount(page, family);
    await page.goto(`/plantoes/${refusedId}`);
    const refusedRequest = page.getByRole('article').filter({ hasText: refusedMotive });
    await refusedRequest.getByRole('button', { name: 'Recusar', exact: true }).click();
    await expect(page.getByText('Agendado · Demanda aberta', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Solicitacoes excepcionais' })).toHaveCount(0);
    expect(await getLocalExceptionalPresenceState(refusedId)).toEqual({
      plantaoStatus: 'agendado',
      requests: [{ tipo: 'checkin', status: 'recusada' }],
      eventTypes: [],
    });
    const accessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(
      accessibility.violations.filter(({ impact }) =>
        ['serious', 'critical'].includes(impact ?? ''),
      ),
    ).toEqual([]);
  } finally {
    for (const plantaoId of plantaoIds) {
      await removeLocalPresenceMedia(professional.id, plantaoId);
      await removeLocalPlantaoFixture(plantaoId);
    }
    if (removeProfileMedia) await removeProfileMedia();
    await family.remove();
    await professional.remove();
  }
});
