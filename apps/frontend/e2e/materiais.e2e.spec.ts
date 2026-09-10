import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import {
  getLocalMaterialState,
  getLocalPatientId,
  removeLocalMaterialFixture,
} from './material-fixture';
import {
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
            context.fillStyle = '#047451';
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

async function capturePresenceEvidence(page: Page) {
  await page.getByRole('button', { name: 'Ativar camera', exact: true }).click();
  const video = page.locator('video');
  await expect.poll(() => video.evaluate((element) => element.videoWidth)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Tirar foto', exact: true }).click();
  await page.getByRole('button', { name: 'Obter localizacao', exact: true }).click();
  await expect(page.getByText(/Localizacao capturada com precisao/i)).toBeVisible();
}

function futureDate(days: number) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

test('familia acompanha material consumido no plantao e recebe alerta critico', async ({
  context,
  page,
}) => {
  test.setTimeout(120_000);
  const family = await createLocalTestUser('familia');
  const professional = await createLocalTestUser('cuidador');
  let removeProfileMedia: (() => Promise<void>) | undefined;
  let plantaoId: string | undefined;
  let materialId: string | undefined;

  try {
    await seedLocalFamilySearchData(family);
    removeProfileMedia = await seedLocalCaregiverReadyData(professional);
    const patientId = await getLocalPatientId(family);
    plantaoId = await seedLocalScheduledPlantao(family, professional);

    await context.grantPermissions(['geolocation'], { origin: localFrontendOrigin });
    await context.setGeolocation({ ...LOCAL_COORDINATES, accuracy: 8 });
    await installLiveCameraSimulation(page);
    await page.setViewportSize({ width: 412, height: 915 });

    const materialName = 'Fralda geriatrica E2E';
    const nextRepurchase = futureDate(30);
    await login(page, family);
    await page.goto(`/pacientes/${patientId}/materiais`);
    await page.getByLabel('Nome', { exact: true }).fill(materialName);
    await page.getByRole('combobox', { name: 'Categoria', exact: true }).selectOption('fralda');
    await page.getByLabel('Quantidade comprada', { exact: true }).fill('10');
    await page.getByRole('combobox', { name: 'Unidade', exact: true }).selectOption('unidade');
    await page.getByLabel('Preco unitario', { exact: true }).fill('12.50');
    await page.getByRole('checkbox', { name: /Lembrete de recompra recorrente/ }).check();
    await page.getByLabel('Repetir a cada quantos dias', { exact: true }).fill('30');
    await page.getByLabel('Próxima recompra', { exact: true }).fill(nextRepurchase);
    await page
      .getByLabel('Observacoes', { exact: true })
      .fill('Material principal para a rotina de higiene.');
    await page.getByRole('button', { name: 'Salvar material', exact: true }).click();

    const inventoryItem = page.getByRole('article').filter({ hasText: materialName });
    await expect(inventoryItem.getByText('10 / 10 unidade', { exact: true })).toBeVisible();
    await expect(page.locator('p').filter({ hasText: 'Compras no mes:' })).toContainText(
      'R$ 125,00',
    );
    const initialMaterial = await getLocalMaterialState(patientId, materialName);
    materialId = initialMaterial.id;
    expect(initialMaterial).toMatchObject({
      purchased: 10,
      remaining: 10,
      unit: 'unidade',
      unitPrice: 12.5,
      repurchaseIntervalDays: 30,
      nextRepurchase,
      consumptions: [],
    });

    await switchAccount(page, professional);
    await page.goto(`/plantoes/${plantaoId}`);
    await page.getByRole('link', { name: 'Fazer check-in', exact: true }).click();
    await capturePresenceEvidence(page);
    await page.getByRole('button', { name: 'Confirmar check-in', exact: true }).click();
    await page.getByRole('link', { name: 'Preencher prontuario', exact: true }).click();

    const consumptionPanel = page.locator('section').filter({ hasText: 'Materiais utilizados' });
    await expect(
      consumptionPanel.getByText('Disponivel: 10 unidade', { exact: true }),
    ).toBeVisible();
    await consumptionPanel.getByRole('spinbutton', { name: 'Quantidade', exact: true }).fill('8');
    await consumptionPanel.getByRole('button', { name: 'Registrar', exact: true }).click();
    await expect(
      consumptionPanel.getByText('Disponivel: 2 unidade', { exact: true }),
    ).toBeVisible();

    await switchAccount(page, family);
    await page.goto(`/pacientes/${patientId}/materiais`);
    await expect(page.getByRole('heading', { name: 'Alertas ativos', exact: true })).toBeVisible();
    await expect(
      page.getByText(`${materialName}: Estoque critico: menos de 3 dias · 2 unidade`, {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page
        .getByRole('article')
        .filter({ hasText: materialName })
        .getByText('2 / 10 unidade', { exact: true }),
    ).toBeVisible();

    expect(await getLocalMaterialState(patientId, materialName)).toMatchObject({
      id: materialId,
      purchased: 10,
      remaining: 2,
      consumptions: [{ quantity: 8, professionalId: professional.id, plantaoId }],
    });
    const accessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(
      accessibility.violations.filter(({ impact }) =>
        ['serious', 'critical'].includes(impact ?? ''),
      ),
    ).toEqual([]);
  } finally {
    if (materialId) await removeLocalMaterialFixture(materialId);
    if (plantaoId) {
      await removeLocalPresenceMedia(professional.id, plantaoId);
      await removeLocalPlantaoFixture(plantaoId);
    }
    if (removeProfileMedia) await removeProfileMedia();
    await family.remove();
    await professional.remove();
  }
});
