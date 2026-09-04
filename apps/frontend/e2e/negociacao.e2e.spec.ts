import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import {
  getLocalNegotiationState,
  removeLocalPlantaoFixture,
  seedLocalDirectInvite,
} from './plantao-fixture';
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

async function propose(page: Page, value: string, observation: string, counter = false) {
  await page.getByLabel(counter ? 'Contraproposta' : 'Valor proposto', { exact: true }).fill(value);
  await page.getByLabel('Observacoes (opcional)', { exact: true }).fill(observation);
  await page
    .getByRole('button', {
      name: counter ? 'Enviar contraproposta' : 'Enviar proposta',
      exact: true,
    })
    .click();
}

test('negociacao aceita e tres rodadas sem acordo respeitam os estados oficiais', async ({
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
    const acceptedId = await seedLocalDirectInvite(family, professional, 31);
    const noAgreementId = await seedLocalDirectInvite(family, professional, 32);
    plantaoIds.push(acceptedId, noAgreementId);

    await page.setViewportSize({ width: 412, height: 915 });
    await login(page, family);
    await page.goto(`/plantoes/${acceptedId}`);
    await expect(page.getByText('Convite enviado · Convite direto', { exact: true })).toBeVisible();
    await propose(page, '250', 'Proposta familiar para fechar o atendimento.');
    await expect(page.getByText('Em negociacao · Convite direto', { exact: true })).toBeVisible();
    await expect(page.getByText('Rodada 1 · R$ 250,00', { exact: true })).toBeVisible();

    await switchAccount(page, professional);
    await page.goto(`/plantoes/${acceptedId}`);
    await page.getByRole('button', { name: 'Aceitar proposta', exact: true }).click();
    await expect(page.getByText('Confirme o aceite definitivo', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Confirmar aceite definitivo', exact: true }).click();
    await expect(page.getByText('Agendado · Convite direto', { exact: true })).toBeVisible();
    expect(await getLocalNegotiationState(acceptedId)).toEqual({
      plantaoStatus: 'agendado',
      valorBruto: 250,
      requestType: 'convite_direto',
      professionalId: professional.id,
      rounds: [{ rodada: 1, proponente: 'familia', valor: 250, status: 'aceita' }],
    });

    await switchAccount(page, family);
    await page.goto(`/plantoes/${noAgreementId}`);
    await propose(page, '240', 'Primeira proposta da familia.');
    await switchAccount(page, professional);
    await page.goto(`/plantoes/${noAgreementId}`);
    await propose(page, '275', 'Contraproposta profissional.', true);
    await switchAccount(page, family);
    await page.goto(`/plantoes/${noAgreementId}`);
    await propose(page, '260', 'Ultima contraproposta familiar.', true);
    await switchAccount(page, professional);
    await page.goto(`/plantoes/${noAgreementId}`);

    await expect(page.getByText('Rodada 3 · R$ 260,00', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Contraproposta', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Recusar proposta', exact: true }).click();
    await expect(page.getByText('Vago · Demanda aberta', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Ainda sem profissional confirmado.', { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tenho interesse', exact: true })).toBeVisible();
    expect(await getLocalNegotiationState(noAgreementId)).toEqual({
      plantaoStatus: 'vago',
      valorBruto: 300,
      requestType: 'demanda_aberta',
      professionalId: null,
      rounds: [
        { rodada: 1, proponente: 'familia', valor: 240, status: 'recusada' },
        { rodada: 2, proponente: 'profissional', valor: 275, status: 'recusada' },
        { rodada: 3, proponente: 'familia', valor: 260, status: 'sem_acordo' },
      ],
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
