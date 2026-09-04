import { describe, expect, it } from 'vitest';

import {
  NegociacaoPlantaoParamSchema,
  NegociarPlantaoBodySchema,
  PlantaoSchema,
  ReagendarPlantaoBodySchema,
  SolicitarRecorrenciaPlantaoBodySchema,
} from './plantao';

describe('schemas de negociacao de plantao', () => {
  it('normaliza valor e observacoes da proposta', () => {
    expect(NegociarPlantaoBodySchema.parse({ valorProposto: '420' })).toEqual({
      valorProposto: 420,
      observacoes: '',
    });
  });

  it('recusa identificadores invalidos', () => {
    expect(() =>
      NegociacaoPlantaoParamSchema.parse({ id: 'invalido', negociacaoId: 'invalido' }),
    ).toThrow();
  });

  it('valida o periodo proposto para reagendamento', () => {
    expect(
      ReagendarPlantaoBodySchema.parse({
        inicioProposto: '2026-08-10T08:00:00-03:00',
        fimProposto: '2026-08-10T16:00:00-03:00',
      }),
    ).toMatchObject({ fimProposto: '2026-08-10T16:00:00-03:00' });
    expect(() =>
      ReagendarPlantaoBodySchema.parse({
        inicioProposto: '2026-08-10T16:00:00-03:00',
        fimProposto: '2026-08-10T08:00:00-03:00',
      }),
    ).toThrow();
  });

  it('limita a recorrencia a intervalos e quantidade finitos', () => {
    expect(
      SolicitarRecorrenciaPlantaoBodySchema.parse({ intervaloDias: '14', totalOcorrencias: '6' }),
    ).toEqual({ intervaloDias: 14, totalOcorrencias: 6 });
    expect(() =>
      SolicitarRecorrenciaPlantaoBodySchema.parse({ intervaloDias: 30, totalOcorrencias: 13 }),
    ).toThrow();
  });

  it('aceita timestamps do PostgreSQL com offset explicito', () => {
    const result = PlantaoSchema.safeParse({
      id: 'd4858cf2-9620-43dd-b7d8-e5b572d353f0',
      familiaId: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
      pacienteId: '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816',
      profissionalId: null,
      tipoSolicitacao: 'demanda_aberta',
      modoEscala: 'livre',
      status: 'vago',
      inicio: '2026-07-20T12:00:00+00:00',
      fim: '2026-07-20T20:00:00+00:00',
      duracaoHoras: 8,
      valorBruto: 200,
      taxaPlataforma: 30,
      taxaSelo: 'sem_selo',
      taxaPercentual: 0.15,
      taxaPolitica: 'selo_versionada',
      valorLiquido: 170,
      alertaTrabalhista: false,
      aceiteRiscoId: null,
      criadoEm: '2026-07-27T17:30:00+00:00',
      atualizadoEm: '2026-07-27T17:30:00+00:00',
    });

    expect(result.success).toBe(true);
  });
});
