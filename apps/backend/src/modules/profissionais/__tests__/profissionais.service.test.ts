import type { ProfissionalPublico } from '@quero-cuidar/shared';
import { describe, expect, it } from 'vitest';

import { calcularDistanciaKm } from '../haversine';
import { estaDisponivel } from '../professional-availability';
import { codigoPublicoProfissional, correspondeAoTermo } from '../professional-search';

const profissional: ProfissionalPublico = {
  id: '4cb63cd6-c3a8-45fd-8f58-08831ca2bc3c',
  usuarioId: '5d6751cb-0c2f-4de4-a08d-8329d4743813',
  codigoPublico: 'QC-B6D97F2C',
  tipo: 'cuidador',
  categoriaAtuacao: 'plantao',
  profissao: 'cuidador',
  especialidade: null,
  nomeCompleto: 'Marina Oliveira Santos',
  cidade: 'Sao Paulo',
  uf: 'SP',
  formacao: 'Curso de cuidador',
  experienciaAnos: 5,
  experienciaProfissional: 'Atuacao em cuidado domiciliar e apoio diario.',
  locaisTrabalho: ['Residencia particular'],
  casosClinicos: ['Alzheimer'],
  cursos: ['Primeiros socorros'],
  especializacoes: [],
  bio: 'Profissional dedicada ao cuidado humanizado e acompanhamento seguro da rotina familiar.',
  modoTrabalho: 'Organizo a rotina e mantenho comunicacao diaria com a familia responsavel.',
  valorHora: 45,
  valorPlantao: null,
  raioAtuacaoKm: 50,
  disponibilidade: [{ dia: 'segunda', inicio: '08:00', fim: '18:00' }],
  fotoUrl: null,
  videoApresentacaoUrl: null,
  score: 4.5,
  selo: 'prata',
  totalPlantoes: 12,
  participaPlantoes: true,
};

describe('busca de profissionais', () => {
  it('calcula a distancia Haversine em quilometros', () => {
    const distance = calcularDistanciaKm(
      { latitude: -23.55052, longitude: -46.63331 },
      { latitude: -22.90685, longitude: -43.1729 },
    );

    expect(distance).toBeGreaterThan(350);
    expect(distance).toBeLessThan(370);
  });

  it('valida a disponibilidade no horario de Sao Paulo', () => {
    expect(estaDisponivel(profissional, '2026-07-20T12:00:00-03:00')).toBe(true);
    expect(estaDisponivel(profissional, '2026-07-20T20:00:00-03:00')).toBe(false);
    expect(
      estaDisponivel(profissional, '2026-07-20T09:00:00-03:00', '2026-07-20T17:00:00-03:00'),
    ).toBe(true);
    expect(
      estaDisponivel(profissional, '2026-07-20T09:00:00-03:00', '2026-07-20T19:00:00-03:00'),
    ).toBe(false);
  });

  it('nunca inclui assistente multidisciplinar em plantao regular', () => {
    expect(estaDisponivel({ ...profissional, tipo: 'assistente', participaPlantoes: false })).toBe(
      false,
    );
  });

  it('gera um codigo publico curto sem expor o identificador interno', () => {
    expect(codigoPublicoProfissional(profissional.usuarioId)).toBe('QC-B6D97F2C');
    expect(codigoPublicoProfissional(profissional.usuarioId)).not.toContain(profissional.usuarioId);
  });

  it('localiza por nome sem acento, codigo, profissao ou especialidade', () => {
    const comEspecialidade = { ...profissional, especialidade: 'Cuidados paliativos' };

    expect(correspondeAoTermo(comEspecialidade, 'marina')).toBe(true);
    expect(correspondeAoTermo(comEspecialidade, 'oliveira')).toBe(true);
    expect(correspondeAoTermo(comEspecialidade, 'b6d97f2c')).toBe(true);
    expect(correspondeAoTermo(comEspecialidade, 'paliativos')).toBe(true);
    expect(correspondeAoTermo(comEspecialidade, 'odontologia')).toBe(false);
  });
});
