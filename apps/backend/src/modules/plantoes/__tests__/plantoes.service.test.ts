import { describe, expect, it } from 'vitest';

import {
  calcularDuracaoHoras,
  calcularPisoNegociacao,
  calcularValoresPlantao,
  atingiuLimiteNegociacao,
  exigeAlertaTrabalhista,
  pacienteNomeVisivel,
  podeConsultarPlantoes,
  rpcError,
} from '../plantoes.service';
import type { Usuario } from '@quero-cuidar/shared';

const usuarioBase: Usuario = {
  id: '2d8e2f77-f90c-4011-969b-cb88a25d5698',
  email: 'usuario@example.com',
  tipo: 'familia',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};

describe('regras de plantao', () => {
  it('calcula duracao em horas', () => {
    expect(calcularDuracaoHoras('2026-07-20T08:00:00-03:00', '2026-07-20T20:30:00-03:00')).toBe(
      12.5,
    );
  });

  it('calcula valores com percentual versionado', () => {
    expect(calcularValoresPlantao(1000, 0.12)).toEqual({
      valorBruto: 1000,
      taxaPlataforma: 120,
      valorLiquido: 880,
    });
  });

  it('exige alerta trabalhista acima de 12 horas', () => {
    expect(exigeAlertaTrabalhista('2026-07-20T08:00:00-03:00', '2026-07-20T20:00:00-03:00')).toBe(
      false,
    );
    expect(exigeAlertaTrabalhista('2026-07-20T08:00:00-03:00', '2026-07-20T20:01:00-03:00')).toBe(
      true,
    );
  });

  it('aplica piso de 70% e encerra na terceira rodada', () => {
    expect(calcularPisoNegociacao(600)).toBe(420);
    expect(atingiuLimiteNegociacao(2)).toBe(false);
    expect(atingiuLimiteNegociacao(3)).toBe(true);
  });

  it('retorna conflito especifico ao repetir interesse no mesmo plantao', () => {
    expect(
      rpcError({
        code: '23505',
        message:
          'duplicate key value violates unique constraint interesses_plantao_plantao_id_profissional_id_key',
      }),
    ).toEqual(
      expect.objectContaining({
        code: 'INTERESSE_PLANTAO_JA_MANIFESTADO',
        statusCode: 409,
        message: 'Voce ja manifestou interesse neste plantao.',
      }),
    );
  });

  it('restringe a consulta aos papeis que participam de plantoes', () => {
    expect(podeConsultarPlantoes(usuarioBase)).toBe(true);
    expect(podeConsultarPlantoes({ ...usuarioBase, tipo: 'cuidador' })).toBe(true);
    expect(podeConsultarPlantoes({ ...usuarioBase, tipo: 'tecnico' })).toBe(true);
    expect(podeConsultarPlantoes({ ...usuarioBase, tipo: 'enfermeiro' })).toBe(true);
    expect(podeConsultarPlantoes({ ...usuarioBase, tipo: 'assistente' })).toBe(false);
    expect(podeConsultarPlantoes({ ...usuarioBase, tipo: 'gestor_escala' })).toBe(false);
    expect(podeConsultarPlantoes({ ...usuarioBase, tipo: 'empresa' })).toBe(false);
    expect(podeConsultarPlantoes({ ...usuarioBase, tipo: 'admin' })).toBe(false);
  });

  it('protege o nome completo da pessoa assistida conforme a relacao com o plantao', () => {
    const row = { familia_id: usuarioBase.id, profissional_id: null };
    expect(pacienteNomeVisivel(usuarioBase, row, 'Maria da Silva')).toBe('Maria da Silva');
    expect(
      pacienteNomeVisivel(
        { ...usuarioBase, id: crypto.randomUUID(), tipo: 'familia' },
        row,
        'Maria da Silva',
      ),
    ).toBeNull();
    expect(pacienteNomeVisivel({ ...usuarioBase, tipo: 'cuidador' }, row, 'Maria da Silva')).toBe(
      'Maria S.',
    );
    expect(
      pacienteNomeVisivel({ ...usuarioBase, tipo: 'assistente' }, row, 'Maria da Silva'),
    ).toBeNull();
  });
});
