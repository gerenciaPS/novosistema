import type { SemanaGestaoEscala } from '@quero-cuidar/shared';
import { describe, expect, it } from 'vitest';

import {
  filtrarPlantoesExportacao,
  gerarMensagensEscala,
  nomeArquivoTexto,
} from './gestao-escala-export';

const semana = {
  inicio: '2026-08-03',
  fim: '2026-08-09',
  visao: 'profissional',
  profissionais: [
    { id: 'prof-ana', nome: 'Ana Souza', categoria: 'cuidador' },
    { id: 'prof-bruna', nome: 'Bruna Lima', categoria: 'enfermeiro' },
  ],
  pagadores: [
    {
      id: 'pag-maria',
      nome: 'Família Maria',
      tipo: 'familia',
      documento: null,
      documentoCadastrado: false,
      familiaId: null,
      status: 'ativo',
    },
    {
      id: 'pag-jose',
      nome: 'Família José',
      tipo: 'familia',
      documento: null,
      documentoCadastrado: false,
      familiaId: null,
      status: 'ativo',
    },
  ],
  plantoes: [
    {
      id: 'plantao-1',
      pacienteId: 'paciente-1',
      pacienteNome: 'Maria',
      profissionalId: 'prof-ana',
      pagadorId: 'pag-maria',
      inicio: '2026-08-03T10:00:00.000Z',
      fim: '2026-08-03T22:00:00.000Z',
      dataLocal: '2026-08-03',
      turno: 'diurno',
      status: 'agendado',
      convitePendente: false,
      confirmadoNoLimite: true,
      excedeLimiteSemanal: false,
      riscoConfirmado: false,
      confirmadosNaSemana: 1,
      pendentesNaSemana: 0,
    },
    {
      id: 'plantao-2',
      pacienteId: 'paciente-2',
      pacienteNome: 'José',
      profissionalId: 'prof-ana',
      pagadorId: 'pag-jose',
      inicio: '2026-08-06T22:00:00.000Z',
      fim: '2026-08-07T10:00:00.000Z',
      dataLocal: '2026-08-06',
      turno: 'noturno',
      status: 'convite_enviado',
      convitePendente: true,
      confirmadoNoLimite: false,
      excedeLimiteSemanal: false,
      riscoConfirmado: false,
      confirmadosNaSemana: 1,
      pendentesNaSemana: 1,
    },
    {
      id: 'plantao-3',
      pacienteId: 'paciente-1',
      pacienteNome: 'Maria',
      profissionalId: 'prof-bruna',
      pagadorId: 'pag-maria',
      inicio: '2026-08-05T10:00:00.000Z',
      fim: '2026-08-05T22:00:00.000Z',
      dataLocal: '2026-08-05',
      turno: 'diurno',
      status: 'agendado',
      convitePendente: false,
      confirmadoNoLimite: true,
      excedeLimiteSemanal: false,
      riscoConfirmado: false,
      confirmadosNaSemana: 1,
      pendentesNaSemana: 0,
    },
  ],
  espacos: [],
} as SemanaGestaoEscala;

describe('exportação da gestão de escala', () => {
  it('gera uma confirmação individual, cronológica e sinaliza convite pendente', () => {
    expect(gerarMensagensEscala(semana, 'profissional', ['prof-ana'])).toEqual([
      {
        profissionalId: 'prof-ana',
        profissionalNome: 'Ana Souza',
        texto:
          'Passando para confirmar os plantões que você se prontificou a fazer nos dias segunda-feira (03/08) das 07:00 às 19:00 e quinta-feira (06/08) das 19:00 às 07:00 (convite ainda não confirmado).',
      },
    ]);
  });

  it('respeita o filtro de família mesmo ao gerar textos por cuidador', () => {
    const filtrados = filtrarPlantoesExportacao(semana, 'pagador', ['pag-maria']);
    expect(filtrados.map((item) => item.id)).toEqual(['plantao-1', 'plantao-3']);
    expect(gerarMensagensEscala(semana, 'pagador', ['pag-maria'])).toHaveLength(2);
  });

  it('gera nome de arquivo seguro', () => {
    expect(nomeArquivoTexto('Ana de Sá', semana.inicio)).toBe(
      'confirmacao-plantoes-ana-de-sa-2026-08-03.txt',
    );
  });
});
