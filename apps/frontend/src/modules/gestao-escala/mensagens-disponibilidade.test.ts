import type { EspacoFechamentoMes } from '@quero-cuidar/shared';
import { describe, expect, it } from 'vitest';

import { gerarMensagemAbertura, gerarMensagemReposicao } from './mensagens-disponibilidade';

const openSpace: EspacoFechamentoMes = {
  id: '9f7b1124-9329-4a6e-90b3-d70760ece3d5',
  pacienteId: '3a258e42-60b7-4cd5-ab3c-fbcdaf328015',
  pacienteNome: 'Maria Souza',
  pagadorId: '83fe274c-3043-4c97-b96c-886f9e430925',
  inicio: '2026-08-05T10:00:00Z',
  fim: '2026-08-05T22:00:00Z',
  dataLocal: '2026-08-05',
  turno: 'diurno',
  situacao: 'aberto',
  podeAlterarNecessidade: true,
};

describe('mensagens de disponibilidade', () => {
  it('gera a abertura sem citar datas especificas', () => {
    const message = gerarMensagemAbertura('2026-08-01');
    expect(message).toContain('Agosto de 2026');
    expect(message).toContain('profissional autônoma (MEI)');
    expect(message).not.toContain('05/08');
  });

  it('lista somente os espacos realmente abertos na reposicao', () => {
    const message = gerarMensagemReposicao('2026-08-01', [
      openSpace,
      { ...openSpace, id: '13a9760d-3b2b-4b3e-9392-935879ce08d5', situacao: 'nao_necessario' },
    ]);
    expect(message).toContain('05/08');
    expect(message.match(/Maria Souza/g)).toHaveLength(1);
  });
});
