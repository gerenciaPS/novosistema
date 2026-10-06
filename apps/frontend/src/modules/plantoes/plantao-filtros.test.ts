import type { Plantao } from '@quero-cuidar/shared';
import { describe, expect, it } from 'vitest';

import { filtrarPlantoes } from './plantao-filtros';

function plantao(id: string, status: Plantao['status'], profissionalId: string | null): Plantao {
  return {
    id,
    status,
    profissionalId,
    familiaId: 'familia',
    pacienteId: 'paciente',
    tipoSolicitacao: 'demanda_aberta',
    modoEscala: 'livre',
    inicio: '2030-01-01T08:00:00Z',
    fim: '2030-01-01T16:00:00Z',
    duracaoHoras: 8,
    valorBruto: 280,
    taxaPlataforma: 42,
    valorLiquido: 238,
    taxaSelo: 'sem_selo',
    taxaPercentual: 0.15,
    taxaPolitica: 'selo_versionada',
    alertaTrabalhista: false,
    aceiteRiscoId: null,
    criadoEm: '2026-09-29T08:00:00Z',
    atualizadoEm: '2026-09-29T08:00:00Z',
  };
}

describe('filtros de plantao', () => {
  it('separa compromissos e historico do profissional das vagas e de outros profissionais', () => {
    const data = [
      plantao('meu', 'agendado', 'eu'),
      plantao('outro', 'agendado', 'outro'),
      plantao('encerrado', 'cancelado', 'eu'),
    ];
    expect(filtrarPlantoes(data, 'confirmados', 'eu').map(({ id }) => id)).toEqual(['meu']);
    expect(filtrarPlantoes(data, 'historico', 'eu').map(({ id }) => id)).toEqual(['encerrado']);
    expect(filtrarPlantoes(data, 'convites', 'eu')).toEqual([]);
  });

  it('oferece somente demandas abertas sem profissional e preserva a listagem completa', () => {
    const data = [
      plantao('vaga', 'vago', null),
      plantao('interesse', 'interesse_manifestado', null),
      plantao('ocupado', 'agendado', 'outro'),
      {
        ...plantao('convite', 'convite_enviado', 'eu'),
        tipoSolicitacao: 'convite_direto' as const,
      },
    ];
    expect(filtrarPlantoes(data, 'oportunidades', 'eu').map(({ id }) => id)).toEqual([
      'vaga',
      'interesse',
    ]);
    expect(filtrarPlantoes(data, 'todos', 'eu')).toEqual(data);
    expect(filtrarPlantoes(data, 'desconhecido', 'eu')).toEqual(data);
  });
});
