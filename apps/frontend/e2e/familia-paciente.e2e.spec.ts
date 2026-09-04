import { expect, test, type Page } from '@playwright/test';

import { createLocalFamilyTestUser, localTestCpf } from './test-user';

async function mockLocalCep(page: Page) {
  await page.route('**/api/v1/perfil/cep/*', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          cep: '30140071',
          logradouro: 'Avenida Afonso Pena',
          bairro: 'Funcionarios',
          cidade: 'Belo Horizonte',
          uf: 'MG',
        },
      }),
    });
  });
}

async function continueForm(page: Page) {
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
}

async function fillAddress(page: Page, number: string) {
  await page.getByLabel('CEP', { exact: true }).fill('30140071');
  await expect(page.getByLabel('Logradouro', { exact: true })).toHaveValue('Avenida Afonso Pena');
  await page.getByLabel('Numero', { exact: true }).fill(number);
}

test('familia completa perfil e cadastra a primeira pessoa assistida', async ({ page }) => {
  test.setTimeout(120_000);
  const user = await createLocalFamilyTestUser();
  const familyCpf = localTestCpf();
  const patientCpf = localTestCpf(10_000);
  await mockLocalCep(page);

  try {
    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill(user.email);
    await page.getByLabel('Senha', { exact: true }).fill(user.password);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/perfil\/completar$/);

    await page.getByLabel('Nome completo', { exact: true }).fill('Familia Teste E2E');
    await page.getByLabel('CPF', { exact: true }).fill(familyCpf);
    await page.getByLabel('RG', { exact: true }).fill('MG1234567');
    await page.getByLabel('Data de nascimento', { exact: true }).fill('1985-05-20');
    await page.getByLabel('Telefone', { exact: true }).fill('31999999999');
    await continueForm(page);

    await expect(page.getByText('Etapa 2 de 3: Endereco')).toBeVisible();
    await fillAddress(page, '1000');
    await continueForm(page);

    await expect(page.getByText('Etapa 3 de 3: Contatos')).toBeVisible();
    await page.getByLabel('Nome do pai', { exact: true }).fill('Pai Teste');
    await page.getByLabel('Nome da mae', { exact: true }).fill('Mae Teste');
    await page
      .getByLabel('Primeiro contato de emergencia', { exact: true })
      .fill('Contato Principal');
    await page.getByLabel('Telefone do primeiro contato', { exact: true }).fill('31988888888');
    await page
      .getByLabel('Segundo contato de emergencia', { exact: true })
      .fill('Contato Secundario');
    await page.getByLabel('Telefone do segundo contato', { exact: true }).fill('31977777777');
    await page
      .getByRole('combobox', { name: 'Como conheceu a Quero Cuidar?', exact: true })
      .selectOption('indicacao');
    await page.getByRole('button', { name: 'Concluir perfil', exact: true }).click();

    await expect(page).toHaveURL(/\/painel$/);
    await expect(page.getByRole('heading', { name: 'Seu cadastro esta pronto.' })).toBeVisible();
    await page.getByRole('link', { name: 'Gerenciar clientes assistidos' }).click();
    await expect(page).toHaveURL(/\/pacientes$/);
    await page.getByRole('link', { name: 'Cadastrar primeira pessoa' }).click();

    await expect(page.getByRole('heading', { name: 'Cadastrar pessoa assistida' })).toBeVisible();
    await page.getByLabel('Nome completo', { exact: true }).fill('Paciente Teste E2E');
    await page.getByLabel('CPF', { exact: true }).fill(patientCpf);
    await page.getByLabel('RG', { exact: true }).fill('MG7654321');
    await page.getByLabel('Data de nascimento', { exact: true }).fill('1950-04-10');
    await page.getByRole('combobox', { name: 'Sexo', exact: true }).selectOption('feminino');
    await continueForm(page);

    await fillAddress(page, '2000');
    await continueForm(page);

    await page
      .getByLabel('Motivo do cuidado', { exact: true })
      .fill('Apoio nas atividades diarias e acompanhamento de mobilidade.');
    await page.getByLabel('Peso (kg) (opcional)', { exact: true }).fill('62');
    await page.getByLabel('Altura (m) (opcional)', { exact: true }).fill('1.60');
    await expect(page.getByText('24.22', { exact: true })).toBeVisible();
    await continueForm(page);

    await page.getByLabel('Nome do responsavel', { exact: true }).fill('Familia Teste E2E');
    await page.getByLabel('Parentesco ou vinculo', { exact: true }).fill('Filha');
    await page.getByLabel('Contato de emergencia', { exact: true }).fill('Contato Principal');
    await page.getByLabel('Telefone do contato', { exact: true }).fill('31988888888');
    await page.getByRole('button', { name: 'Salvar cadastro', exact: true }).click();

    await expect(page).toHaveURL(/\/pacientes\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { name: 'Paciente Teste E2E' })).toBeVisible();
    await expect(page.getByText('IMC: 24.22', { exact: true })).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
  } finally {
    await user.remove();
  }
});
