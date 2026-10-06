import type { Usuario } from '@quero-cuidar/shared';
import { describe, expect, it } from 'vitest';

import { listarVerificacoesProfissionais } from '../perfil-verificacao.service';

const familia: Usuario = {
  id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'familia@example.test',
  tipo: 'familia',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};

describe('verificacao documental profissional', () => {
  it('bloqueia a fila antes de consultar o banco quando o usuario nao e administrador', async () => {
    await expect(listarVerificacoesProfissionais(familia, 'token-familia')).rejects.toMatchObject({
      code: 'ACESSO_NEGADO',
      statusCode: 403,
    });
  });
});
