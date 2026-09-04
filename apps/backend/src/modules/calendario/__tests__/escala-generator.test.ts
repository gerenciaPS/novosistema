import { CriarEscalaAssistenciaBodySchema } from '@quero-cuidar/shared';
import { describe, expect, it } from 'vitest';

import { gerarOcorrenciasEscala } from '../escala-generator';

function input(overrides: Record<string, unknown>) {
  return CriarEscalaAssistenciaBodySchema.parse({
    tipo: 'vinte_quatro_horas',
    dataInicio: '2026-08-01',
    dataFim: '2026-08-03',
    horarioDiurnoInicio: '07:00',
    horarioDiurnoFim: '19:00',
    horarioNoturnoInicio: '19:00',
    horarioNoturnoFim: '07:00',
    valorEstimado: 300,
    ...overrides,
  });
}

describe('gerador de escala assistencial', () => {
  it('separa a cobertura de 24 horas em blocos diurno e noturno', () => {
    const resultado = gerarOcorrenciasEscala(input({}));
    expect(resultado.ocorrencias).toHaveLength(6);
    expect(resultado.ocorrencias.slice(0, 2)).toEqual([
      expect.objectContaining({ tipo_turno: 'diurno_12h', valor_estimado: 300 }),
      expect.objectContaining({ tipo_turno: 'noturno_12h', valor_estimado: 300 }),
    ]);
    expect(
      (new Date(resultado.ocorrencias[1]!.fim).getTime() -
        new Date(resultado.ocorrencias[1]!.inicio).getTime()) /
        3_600_000,
    ).toBe(12);
  });

  it('gera dias ativos e folgas bloqueadas a partir do primeiro plantao 12x36', () => {
    const resultado = gerarOcorrenciasEscala(
      input({ tipo: 'doze_trinta_seis_diurna_um', dataFim: '2026-08-06' }),
    );
    expect(resultado.ocorrencias).toHaveLength(6);
    expect(resultado.ocorrencias.map((item) => item.inicio.slice(0, 10))).toEqual([
      '2026-08-01',
      '2026-08-02',
      '2026-08-03',
      '2026-08-04',
      '2026-08-05',
      '2026-08-06',
    ]);
    expect(resultado.ocorrencias.map((item) => item.status)).toEqual([
      'vago',
      'folga_escala',
      'vago',
      'folga_escala',
      'vago',
      'folga_escala',
    ]);
    expect(resultado.ocorrencias.filter((item) => item.status === 'folga_escala'))
      .toEqual(expect.arrayContaining([expect.objectContaining({ valor_estimado: 0 })]));
  });

  it('aplica a mesma alternancia somente ao bloco noturno', () => {
    const resultado = gerarOcorrenciasEscala(
      input({ tipo: 'doze_trinta_seis_noturna_um', dataFim: '2026-08-04' }),
    );
    expect(resultado.ocorrencias.map((item) => [item.tipo_turno, item.status])).toEqual([
      ['noturno_12h', 'vago'],
      ['noturno_12h', 'folga_escala'],
      ['noturno_12h', 'vago'],
      ['noturno_12h', 'folga_escala'],
    ]);
  });

  it('respeita dias da semana e recorrencia customizada', () => {
    const resultado = gerarOcorrenciasEscala(
      input({
        tipo: 'customizada',
        dataInicio: '2026-08-03',
        dataFim: '2026-08-16',
        diasSemana: [1, 3],
        intervaloSemanas: 2,
        horarioInicio: '09:00',
        horarioFim: '13:00',
      }),
    );
    expect(resultado.ocorrencias).toHaveLength(2);
    expect(resultado.ocorrencias.every((item) => item.tipo_turno === 'customizado')).toBe(true);
  });
});
