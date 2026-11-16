import { describe, expect, it } from 'vitest';

import { RegistrarBodySchema } from './auth';
import {
  AtualizarCompartilhamentoGestorBodySchema,
  ConvidarGestorEscalaBodySchema,
} from './gestao-escala';
import {
  AtribuirPlantoesMensaisBodySchema,
  CancelarPlantaoMensalBodySchema,
  CriarEspacoExtraBodySchema,
  EditarEspacoMensalBodySchema,
  SalvarConfiguracaoCasaBodySchema,
} from './gestao-escala-mensal';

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
    ).toEqual({
      email: 'gestor@example.com',
      nomeCompleto: 'Gestora de Escala',
      cargo: 'gestor_escala',
    });
  });

  it('aceita somente as categorias previstas de compartilhamento', () => {
    expect(
      AtualizarCompartilhamentoGestorBodySchema.safeParse({
        categoria: 'financeiro',
        habilitado: true,
      }).success,
    ).toBe(false);
  });

  it('valida a configuracao mensal de uma casa', () => {
    const result = SalvarConfiguracaoCasaBodySchema.parse({
      modalidade: 'vinte_quatro_horas',
      diasSemana: [0, 1, 2, 3, 4, 5, 6],
      horarioDiaInicio: '07:00',
      horarioDiaFim: '19:00',
      horarioNoiteInicio: '19:00',
      horarioNoiteFim: '07:00',
      valorPadrao: '250.50',
      pagadorPadraoId: null,
    });
    expect(result.valorPadrao).toBe(250.5);
  });

  it('rejeita um plantao extra cujo fim antecede o inicio', () => {
    expect(
      CriarEspacoExtraBodySchema.safeParse({
        inicio: '2027-01-10T19:00:00-03:00',
        fim: '2027-01-10T07:00:00-03:00',
        valor: 250,
      }).success,
    ).toBe(false);
  });

  it('exige profissional, pagador e valor positivo na atribuicao mensal', () => {
    expect(
      AtribuirPlantoesMensaisBodySchema.safeParse({
        espacoIds: ['8dcb5860-c1ee-47a3-a2cb-3c923f5f8770'],
        profissionalId: 'd078c72d-69e2-4fa7-9b3a-74e0ea3fa2a9',
        valor: 0,
        pagadorId: '1426d4c5-21fd-42f9-acc3-4d8210fca513',
        quemPaga: 'familia',
        destinatarioNota: 'familia',
      }).success,
    ).toBe(false);
  });

  it('valida edicao pontual e exige justificativa de cancelamento', () => {
    expect(
      EditarEspacoMensalBodySchema.safeParse({
        plantaoId: null,
        inicio: '2026-10-21T07:00:00-03:00',
        fim: '2026-10-21T19:00:00-03:00',
        valor: 250,
        observacoes: 'Consulta pela manhã.',
      }).success,
    ).toBe(true);
    expect(
      CancelarPlantaoMensalBodySchema.safeParse({
        motivoCodigo: 'alteracao_demanda',
        motivoTexto: 'x',
      }).success,
    ).toBe(false);
  });
});
