import type { TemplateProntuario } from '@quero-cuidar/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import {
  buscarTemplateProntuario,
  removerTemplateProntuario,
  salvarTemplateProntuario,
} from './prontuarios-api';
import { ProntuarioTemplateManager } from './ProntuarioTemplateManager';

vi.mock('./prontuarios-api', () => ({
  buscarTemplateProntuario: vi.fn(),
  salvarTemplateProntuario: vi.fn(),
  removerTemplateProntuario: vi.fn(),
}));

const pacienteId = '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816';
const template: TemplateProntuario = {
  id: 'df23516c-d1b1-4472-a254-421f131d699b',
  pacienteId,
  nome: 'Rotina domiciliar',
  orientacoesProfissional: 'Priorizar hidratacao.',
  atividadesSugeridas: ['Oferecer agua'],
  camposAdicionais: [],
  criadoEm: '2026-07-27T12:00:00.000Z',
  atualizadoEm: '2026-07-27T12:00:00.000Z',
};

describe('ProntuarioTemplateManager', () => {
  it('permite configurar atividade e campo adicional obrigatorio', async () => {
    vi.stubGlobal('crypto', { randomUUID: () => '04c73f42-3600-4a66-8854-5514c49ece0c' });
    vi.mocked(buscarTemplateProntuario).mockResolvedValue(null);
    vi.mocked(salvarTemplateProntuario).mockResolvedValue(template);
    vi.mocked(removerTemplateProntuario).mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ProntuarioTemplateManager pacienteId={pacienteId} />
      </QueryClientProvider>,
    );

    await user.type(screen.getByLabelText('Nome do template'), template.nome);
    await user.type(screen.getByLabelText('Atividades sugeridas (uma por linha)'), 'Oferecer agua');
    await user.click(screen.getByRole('button', { name: 'Adicionar campo' }));
    await user.type(screen.getByLabelText('Rotulo do campo'), 'Aceitacao alimentar');
    await user.click(screen.getByLabelText('Obrigatorio'));
    await user.click(screen.getByRole('button', { name: 'Salvar template' }));

    expect(salvarTemplateProntuario).toHaveBeenCalledWith(
      pacienteId,
      expect.objectContaining({
        atividadesSugeridas: ['Oferecer agua'],
        camposAdicionais: [
          expect.objectContaining({ rotulo: 'Aceitacao alimentar', obrigatorio: true }),
        ],
      }),
    );
  });
});
