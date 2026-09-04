import { describe, expect, it } from 'vitest';

import { RegistrarBodySchema } from './auth';
import {
  AtualizarCompartilhamentoGestorBodySchema,
  ConvidarGestorEscalaBodySchema,
} from './gestao-escala';

describe('contratos da gestao de escala', () => {
  it('nao permite cadastro publico do gestor de escala', () => {
    const result = RegistrarBodySchema.safeParse({
      email: 'gestor@example.com',
      senha: 'Senha@Forte1',
      tipo: 'gestor_escala',
      aceiteTermos: true,
    });
    expect(result.success).toBe(false);
  });

  it('normaliza o convite administrativo', () => {
    expect(
      ConvidarGestorEscalaBodySchema.parse({
        email: ' GESTOR@example.com ',
        nomeCompleto: ' Gestora de Escala ',
      }),
    ).toEqual({ email: 'gestor@example.com', nomeCompleto: 'Gestora de Escala' });
  });

  it('aceita somente as categorias previstas de compartilhamento', () => {
    expect(
      AtualizarCompartilhamentoGestorBodySchema.safeParse({
        categoria: 'financeiro',
        habilitado: true,
      }).success,
    ).toBe(false);
  });
});
