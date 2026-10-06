import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import {
  confirmLocalPayment,
  seedLocalPendingPayment,
  seedLocalScheduledPlantao,
} from './plantao-fixture';
import {
  createLocalTestUser,
  localBackendPost,
  localTestServices,
  loginLocalTestUser,
  seedLocalCaregiverReadyData,
  seedLocalFamilySearchData,
} from './test-user';

const motivo = 'Imprevisto familiar que impede o atendimento combinado.';

test('desistencia exige titular e confirmacao, registra motivo e solicita estorno sem duplicar', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const family = await createLocalTestUser('familia');
  const professional = await createLocalTestUser('cuidador');
  const outsider = await createLocalTestUser('cuidador');
  let removeOutsiderMedia: (() => Promise<void>) | undefined;
  let removeMedia: (() => Promise<void>) | undefined;
  const { client } = localTestServices();
  try {
    await seedLocalFamilySearchData(family);
    removeMedia = await seedLocalCaregiverReadyData(professional);
    removeOutsiderMedia = await seedLocalCaregiverReadyData(outsider);
    const id = await seedLocalScheduledPlantao(family, professional, false, 40);
    await seedLocalPendingPayment(id, family.id);
    await confirmLocalPayment(id);
    const familyToken = await loginLocalTestUser(family);
    const outsiderToken = await loginLocalTestUser(outsider);
    await expect(
      localBackendPost(`/plantoes/${id}/desistir`, familyToken, { motivo }),
    ).rejects.toThrow(/403/);
    await expect(
      localBackendPost(`/plantoes/${id}/desistir`, outsiderToken, { motivo }),
    ).rejects.toThrow(/404/);

    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill(professional.email);
    await page.getByLabel('Senha', { exact: true }).fill(professional.password);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/painel$/);
    await page.goto(`/plantoes/${id}`);
    await page.getByRole('button', { name: 'Solicitar cancelamento', exact: true }).click();
    const confirm = page.getByRole('button', { name: 'Confirmar desistência', exact: true });
    await expect(confirm).toBeDisabled();
    await page.getByLabel('Motivo', { exact: true }).fill(motivo);
    await expect(confirm).toBeDisabled();
    await page.getByRole('checkbox', { name: /Confirmo que não poderei/ }).check();
    await expect(confirm).toBeEnabled();
    for (const theme of ['Tema claro', 'Tema escuro']) {
      await page.getByRole('button', { name: theme, exact: true }).click();
      await page.evaluate(() =>
        Promise.all(
          document.getAnimations().map((animation) => animation.finished.catch(() => undefined)),
        ),
      );
      const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(
        audit.violations.filter(({ impact }) => ['serious', 'critical'].includes(impact ?? '')),
      ).toEqual([]);
    }
    const endpoint = '**/api/v1/plantoes/*/desistir';
    await page.route(endpoint, (route) =>
      route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'PLANTAO_TRANSICAO_INVALIDA',
            message: 'Não foi possível registrar a desistência. Tente novamente.',
          },
        }),
      }),
    );
    await confirm.click();
    await expect(page.getByRole('alert')).toHaveText(
      'Não foi possível registrar a desistência. Tente novamente.',
    );
    await page.unroute(endpoint);
    await confirm.click();
    await expect(page.getByText('Cancelado · Demanda aberta', { exact: true })).toBeVisible();
    await expect(confirm).not.toBeVisible();
    const professionalToken = await loginLocalTestUser(professional);
    await expect(
      localBackendPost(`/plantoes/${id}/desistir`, professionalToken, { motivo }),
    ).rejects.toThrow(/409/);

    const record = await client
      .from('desistencias_profissional_plantao')
      .select('*')
      .eq('plantao_id', id);
    expect(record.error).toBeNull();
    expect(record.data).toHaveLength(1);
    expect(record.data?.[0]).toMatchObject({
      motivo,
      familia_id: family.id,
      profissional_id: professional.id,
    });
    expect(Number(record.data?.[0].antecedencia_horas)).toBeGreaterThan(24);
    const notifications = await client
      .from('notificacoes')
      .select('usuario_id')
      .eq('plantao_id', id)
      .eq('tipo', 'plantao_cancelado_profissional');
    expect(notifications.error).toBeNull();
    expect(notifications.data).toEqual([{ usuario_id: family.id }]);
    const payment = await client
      .from('pagamentos')
      .select('status,estorno_status')
      .eq('plantao_id', id)
      .single();
    expect(payment.error).toBeNull();
    expect(payment.data).toEqual({ status: 'CONFIRMED', estorno_status: 'solicitado' });
    await page.goto('/plantoes?filtro=confirmados');
    await expect(page.getByRole('heading', { name: 'Nenhum plantão neste filtro' })).toBeVisible();
    await page.getByRole('button', { name: 'Histórico', exact: true }).click();
    await expect(page.getByRole('article').getByText('Cancelado', { exact: true })).toBeVisible();
  } finally {
    if (removeMedia) await removeMedia();
    if (removeOutsiderMedia) await removeOutsiderMedia();
    await family.remove();
    await professional.remove();
    await outsider.remove();
  }
});

test('desistencia proxima exige analise manual e depois do inicio e bloqueada', async () => {
  test.setTimeout(120_000);
  const family = await createLocalTestUser('familia');
  const professional = await createLocalTestUser('cuidador');
  let removeMedia: (() => Promise<void>) | undefined;
  const { client } = localTestServices();
  try {
    await seedLocalFamilySearchData(family);
    removeMedia = await seedLocalCaregiverReadyData(professional);
    const nearId = await seedLocalScheduledPlantao(family, professional, false, 0.5);
    const startedId = await seedLocalScheduledPlantao(family, professional, true, 40);
    await seedLocalPendingPayment(nearId, family.id);
    await confirmLocalPayment(nearId);
    const token = await loginLocalTestUser(professional);
    await expect(
      localBackendPost(`/plantoes/${nearId}/desistir`, token, { motivo: 'curto' }),
    ).rejects.toThrow(/400/);
    await expect(
      localBackendPost(`/plantoes/${startedId}/desistir`, token, { motivo }),
    ).rejects.toThrow(/409/);
    const result = await localBackendPost<{ data: { status: string } }>(
      `/plantoes/${nearId}/desistir`,
      token,
      { motivo },
    );
    expect(result.data.status).toBe('cancelado');
    const payment = await client
      .from('pagamentos')
      .select('status,estorno_status')
      .eq('plantao_id', nearId)
      .single();
    expect(payment.error).toBeNull();
    expect(payment.data).toEqual({ status: 'CONFIRMED', estorno_status: 'analise_manual' });
    const started = await client.from('plantoes').select('status').eq('id', startedId).single();
    expect(started.error).toBeNull();
    expect(started.data?.status).toBe('agendado');
  } finally {
    if (removeMedia) await removeMedia();
    await family.remove();
    await professional.remove();
  }
});
