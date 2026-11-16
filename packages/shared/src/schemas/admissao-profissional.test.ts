import { describe, expect, it } from 'vitest';

import {
  FinalizarEntrevistaAdmissaoBodySchema,
  ListarProfissionaisEmpresaQuerySchema,
  SalvarEntrevistaAdmissaoBodySchema,
} from './admissao-profissional';

const interviewerId = '0d2c3ce6-a37a-4c2e-9f85-b0a77e04fe70';

describe('entrevista empresarial de admissao', () => {
  it('permite salvar um rascunho incompleto', () => {
    const result = SalvarEntrevistaAdmissaoBodySchema.safeParse({
      entrevistadorId: interviewerId,
      dataEntrevista: '2026-10-26',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.profissional.nomeCompleto).toBe('');
      expect(result.data.sensiveis.religiao).toBe('');
    }
  });

  it('bloqueia a finalizacao sem dados obrigatorios e consentimento', () => {
    const result = FinalizarEntrevistaAdmissaoBodySchema.safeParse({
      entrevistadorId: interviewerId,
      dataEntrevista: '2026-10-26',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path.join('.'))).toEqual(
        expect.arrayContaining([
          'profissional.nomeCompleto',
          'profissional.cpf',
          'profissional.dataNascimento',
          'profissional.celular',
          'parecerFinal',
          'consentimento',
        ]),
      );
    }
  });

  it('aceita uma entrevista completa sem foto, video ou login', () => {
    const result = FinalizarEntrevistaAdmissaoBodySchema.safeParse({
      entrevistadorId: interviewerId,
      dataEntrevista: '2026-10-26',
      profissional: {
        nomeCompleto: 'Maria de Souza Silva',
        cpf: '52998224725',
        dataNascimento: '1985-04-10',
        celular: '31999998888',
        categoria: 'cuidador',
      },
      parecerFinal: 'aprovado',
      consentimento: true,
      consentimentoEm: '2026-10-26T15:00:00-03:00',
    });
    expect(result.success).toBe(true);
  });

  it('interpreta corretamente filtros booleanos vindos da URL', () => {
    expect(ListarProfissionaisEmpresaQuerySchema.parse({ cursoCuidador: 'false' })).toMatchObject({
      cursoCuidador: false,
    });
    expect(ListarProfissionaisEmpresaQuerySchema.parse({ habilitacao: 'true' })).toMatchObject({
      habilitacao: true,
    });
  });
});
