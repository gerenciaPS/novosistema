import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { removeLocalPlantaoFixture, seedLocalScheduledPlantao } from './plantao-fixture';
import { getLocalRecurrenceState, getLocalReschedulingState } from './scheduling-fixture';
import {
  createLocalTestUser,
  seedLocalCaregiverReadyData,
  seedLocalFamilySearchData,
} from './test-user';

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

function datetimeLocal(value: Date) {
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
}

async function proposeRescheduling(page: Page, plantaoId: string, input: string) {
  await page.goto(`/plantoes/${plantaoId}`);
  await page.getByLabel('Novo inicio', { exact: true }).fill(input);
  await page.getByRole('button', { name: 'Propor novo horario', exact: true }).click();
  await expect(page.getByText('Aguardando profissional', { exact: false })).toBeVisible();
}

async function proposeRecurrence(
  page: Page,
  plantaoId: string,
  intervalLabel: string,
  total: string,
) {
  await page.goto(`/plantoes/${plantaoId}`);
  await page
    .getByRole('combobox', { name: 'Repetir', exact: true })
    .selectOption({ label: intervalLabel });
  await page.getByLabel('Total de plantoes', { exact: true }).fill(total);
  await page.getByRole('button', { name: 'Propor serie ao profissional', exact: true }).click();
  await expect(
    page.getByText('Aguardando resposta do profissional.', { exact: true }),
  ).toBeVisible();
}

test('reagendamento e recorrencia futuros exigem consentimento e preservam o compromisso', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const family = await createLocalTestUser('familia');
  const professional = await createLocalTestUser('cuidador');
  let removeProfileMedia: (() => Promise<void>) | undefined;
  const plantaoIds: string[] = [];

  try {
    await seedLocalFamilySearchData(family);
    removeProfileMedia = await seedLocalCaregiverReadyData(professional);
    const reschedulingId = await seedLocalScheduledPlantao(family, professional, false, 40);
    const acceptedRecurrenceId = await seedLocalScheduledPlantao(family, professional, false, 55);
    const refusedRecurrenceId = await seedLocalScheduledPlantao(family, professional, false, 60);
    plantaoIds.push(reschedulingId, acceptedRecurrenceId, refusedRecurrenceId);

    const original = await getLocalReschedulingState(reschedulingId);
    const refusedInput = datetimeLocal(new Date(Date.parse(original.start) + 2 * 60 * 60 * 1000));
    const acceptedInput = datetimeLocal(new Date(Date.parse(original.start) + 24 * 60 * 60 * 1000));
    const acceptedStart = new Date(acceptedInput).toISOString();

    await page.setViewportSize({ width: 412, height: 915 });
    await login(page, family);
    await proposeRescheduling(page, reschedulingId, refusedInput);

    await switchAccount(page, professional);
    await page.goto(`/plantoes/${reschedulingId}`);
    await page.getByRole('button', { name: 'Manter horario atual', exact: true }).click();
    await expect(page.getByText(/^Recusado ·/)).toBeVisible();
    const refusedState = await getLocalReschedulingState(reschedulingId);
    expect(refusedState.start).toBe(original.start);
    expect(refusedState.end).toBe(original.end);
    expect(refusedState.requests.map(({ status }) => status)).toEqual(['recusada']);

    await switchAccount(page, family);
    await proposeRescheduling(page, reschedulingId, acceptedInput);
    await proposeRecurrence(page, acceptedRecurrenceId, 'A cada 2 semanas', '3');
    await proposeRecurrence(page, refusedRecurrenceId, 'Toda semana', '2');

    await switchAccount(page, professional);
    await page.goto(`/plantoes/${reschedulingId}`);
    await page.getByRole('button', { name: 'Aceitar novo horario', exact: true }).click();
    await expect(page.getByText(/^Aceito ·/)).toBeVisible();

    await page.goto(`/plantoes/${acceptedRecurrenceId}`);
    await page.getByRole('button', { name: 'Aceitar serie', exact: true }).click();
    await expect(page.getByText('Serie ativa · 3 ocorrencias', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /^Plantao/ })).toHaveCount(3);

    await page.goto(`/plantoes/${refusedRecurrenceId}`);
    await page.getByRole('button', { name: 'Recusar serie', exact: true }).click();
    await expect(
      page.getByText('Esta proposta de serie foi recusada e nao criou novos plantoes.', {
        exact: true,
      }),
    ).toBeVisible();

    const acceptedRescheduling = await getLocalReschedulingState(reschedulingId);
    expect(acceptedRescheduling).toMatchObject({
      start: acceptedStart,
      value: original.value,
      durationHours: original.durationHours,
      status: 'agendado',
    });
    expect(acceptedRescheduling.requests.map(({ status }) => status)).toEqual([
      'recusada',
      'aceita',
    ]);

    const acceptedRecurrence = await getLocalRecurrenceState(acceptedRecurrenceId);
    expect(acceptedRecurrence.linkedToBase).toBe(true);
    expect(acceptedRecurrence.series).toEqual({
      status: 'ativa',
      intervalDays: 14,
      totalOccurrences: 3,
    });
    expect(acceptedRecurrence.occurrences).toHaveLength(3);
    expect(acceptedRecurrence.occurrences.map(({ number }) => number)).toEqual([1, 2, 3]);
    expect(
      acceptedRecurrence.occurrences.every(
        ({ value, durationHours, status }) =>
          value === 280 && durationHours === 8 && status === 'agendado',
      ),
    ).toBe(true);
    expect(
      acceptedRecurrence.occurrences.slice(1).every((item, index) => {
        const previous = acceptedRecurrence.occurrences[index];
        return Date.parse(item.start) - Date.parse(previous.start) === 14 * 24 * 60 * 60 * 1000;
      }),
    ).toBe(true);

    expect(await getLocalRecurrenceState(refusedRecurrenceId)).toEqual({
      linkedToBase: false,
      series: { status: 'recusada', intervalDays: 7, totalOccurrences: 2 },
      occurrences: [],
    });
    const accessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(
      accessibility.violations.filter(({ impact }) =>
        ['serious', 'critical'].includes(impact ?? ''),
      ),
    ).toEqual([]);
  } finally {
    for (const plantaoId of plantaoIds) await removeLocalPlantaoFixture(plantaoId);
    if (removeProfileMedia) await removeProfileMedia();
    await family.remove();
    await professional.remove();
  }
});
