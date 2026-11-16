import { describe, expect, it } from 'vitest';

import { ClienteAssistidoEmpresaInputSchema, FamiliaEmpresaInputSchema } from './cadastro-empresa';

describe('cadastros operacionais da empresa', () => {
  it('normaliza os dados essenciais da familia', () => {
    const result = FamiliaEmpresaInputSchema.parse({
      nomeResponsavel: '  Ana da Silva  ',
      cpf: '111.444.777-35',
      telefone: '(31) 99999-0000',
    });

    expect(result).toMatchObject({
      nomeResponsavel: 'Ana da Silva',
      cpf: '11144477735',
      telefone: '31999990000',
      ativo: true,
    });
  });

  it('exige que o cliente esteja vinculado a uma familia', () => {
    const result = ClienteAssistidoEmpresaInputSchema.safeParse({
      familiaEmpresaId: '',
      nomeCompleto: 'Cliente Assistido',
    });

    expect(result.success).toBe(false);
  });
});
