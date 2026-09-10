import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import {
  confirmLocalPayment,
  getLocalPostCareState,
  getLocalPlantaoOperationalState,
  removeLocalPlantaoFixture,
  removeLocalPresenceMedia,
  seedLocalScheduledPlantao,
  seedLocalPendingPayment,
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
            context.fillStyle = '#047857';
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.fillStyle = '#ffffff';
            context.font = '28px sans-serif';
            context.fillText('Camera local E2E', 190, 245);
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

async function capturePresenceEvidence(page: Page) {
  await page.getByRole('button', { name: 'Ativar camera', exact: true }).click();
  const video = page.locator('video');
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate((element) => element.videoWidth)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Tirar foto', exact: true }).click();
  await expect(page.getByAltText('Foto capturada para registro de presenca')).toBeVisible();

  await page.getByRole('button', { name: 'Obter localizacao', exact: true }).click();
  await expect(page.getByText(/Localizacao capturada com precisao/i)).toBeVisible();
}

test('plantao percorre pagamento, check-in, prontuario, checkout e avaliacao', async ({
  context,
  page,
}) => {
  test.setTimeout(120_000);
  const family = await createLocalTestUser('familia');
  const professional = await createLocalTestUser('cuidador');
  let removeProfileMedia: (() => Promise<void>) | undefined;
  let plantaoId: string | undefined;

  try {
    await seedLocalFamilySearchData(family);
    removeProfileMedia = await seedLocalCaregiverReadyData(professional);
    plantaoId = await seedLocalScheduledPlantao(family, professional);
    await seedLocalPendingPayment(plantaoId, family.id);

    await context.grantPermissions(['geolocation'], { origin: localFrontendOrigin });
    await context.setGeolocation({ ...LOCAL_COORDINATES, accuracy: 8 });
    await installLiveCameraSimulation(page);
    await page.setViewportSize({ width: 412, height: 915 });

    await login(page, family);
    await page.goto(`/plantoes/${plantaoId}/pagar`);
    await expect(page.getByRole('heading', { name: 'Pagamento do plantao' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Aguardando pagamento' })).toBeVisible();
    await expect(page.getByAltText('QR Code Pix da cobranca')).toBeVisible();
    await expect(page.getByText('Aguardando check-in para confirmar a cobranca')).toBeVisible();
    await page.getByRole('button', { name: 'Sair', exact: true }).click();

    await login(page, professional);
    await page.goto(`/plantoes/${plantaoId}`);

    await expect(page.getByText('Agendado · Demanda aberta', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Fazer check-in', exact: true }).click();
    await capturePresenceEvidence(page);
    await page.getByRole('button', { name: 'Confirmar check-in', exact: true }).click();

    await expect(page).toHaveURL(new RegExp(`/plantoes/${plantaoId}$`));
    await expect(page.getByText('Em andamento · Demanda aberta', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Preencher prontuario', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Prontuario do plantao' })).toBeVisible();
    await page
      .getByLabel('Descricao do cuidado realizado', { exact: true })
      .fill('Acompanhamento realizado com mobilidade assistida e rotina segura.');
    await page
      .getByLabel('Confirmo que executei as tarefas combinadas para este plantao.', {
        exact: true,
      })
      .check();
    await page
      .getByLabel('Estado geral inicial', { exact: true })
      .fill('Paciente consciente, orientada e em bom estado geral.');
    await page.getByLabel('Mobilidade', { exact: true }).fill('Assistida');
    await page.getByLabel('Integridade da pele', { exact: true }).fill('Preservada');
    await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();

    await expect(page.getByText('Alteracoes salvas', { exact: true })).toBeVisible();
    await expect(page.getByText('Pronto para finalizar', { exact: true })).toBeVisible();
    const accessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(
      accessibility.violations.filter(({ impact }) =>
        ['serious', 'critical'].includes(impact ?? ''),
      ),
    ).toEqual([]);

    await page.getByRole('link', { name: 'Voltar ao plantao', exact: true }).click();
    await page.getByRole('link', { name: 'Fazer check-out', exact: true }).click();
    await capturePresenceEvidence(page);
    await page.getByLabel('PIN de assinatura', { exact: true }).fill('4821');
    await page.getByRole('button', { name: 'Confirmar check-out', exact: true }).click();

    await expect(page).toHaveURL(new RegExp(`/plantoes/${plantaoId}$`));
    await expect(page.getByText('Finalizado · Demanda aberta', { exact: true })).toBeVisible();
    const state = await getLocalPlantaoOperationalState(plantaoId);
    expect(state).toEqual({
      plantaoStatus: 'finalizado',
      eventTypes: ['checkin', 'checkout'],
      prontuarioStatus: 'finalizado',
      prontuarioCompleto: true,
      assinaturaRegistrada: true,
      finalizado: true,
    });
    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);

    await confirmLocalPayment(plantaoId);
    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    await login(page, family);
    await page.goto(`/plantoes/${plantaoId}/pagar`);
    await expect(page.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible();
    await expect(
      page.getByText('Cobranca confirmada para este plantao apos o check-in'),
    ).toBeVisible();

    await page.goto(`/plantoes/${plantaoId}`);
    await page.getByRole('link', { name: 'Avaliar experiencia', exact: true }).click();
    await page.getByLabel('Nota de 0 a 5', { exact: true }).fill('4.8');
    await page
      .getByLabel('Comentario publico (opcional)', { exact: true })
      .fill('Cuidado atencioso, pontual e muito bem registrado.');
    await page
      .getByLabel('Comentario privado (opcional)', { exact: true })
      .fill('A comunicacao com a familia foi clara durante todo o plantao.');
    await page.getByRole('button', { name: 'Enviar avaliacao', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Avaliacao registrada' })).toBeVisible();

    const postCareState = await getLocalPostCareState(plantaoId);
    expect(postCareState).toEqual({
      paymentStatus: 'CONFIRMED',
      checkinConfirmation: 'confirmado',
      paid: true,
      evaluationType: 'familia_para_profissional',
      score: 4.8,
      publicComment: 'Cuidado atencioso, pontual e muito bem registrado.',
      privateComment: 'A comunicacao com a familia foi clara durante todo o plantao.',
    });
  } finally {
    if (plantaoId) await removeLocalPresenceMedia(professional.id, plantaoId);
    if (removeProfileMedia) await removeProfileMedia();
    if (plantaoId) await removeLocalPlantaoFixture(plantaoId);
    await family.remove();
    await professional.remove();
  }
});
