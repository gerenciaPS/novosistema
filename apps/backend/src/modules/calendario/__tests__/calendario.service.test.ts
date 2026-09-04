import { PlantaoCalendarioSchema, type PlantaoCalendario } from '@quero-cuidar/shared';
import { describe, expect, it } from 'vitest';

import {
  agregarResumoCalendario,
  derivarStatusFinanceiro,
  derivarStatusVisual,
} from '../calendario.service';

function plantao(
  status: PlantaoCalendario['status'],
  valorBruto: number,
  financeiro: PlantaoCalendario['financeiro']['status'],
  profissional = true,
) {
  return PlantaoCalendarioSchema.parse({
    id: crypto.randomUUID(),
    pacienteId: '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816',
    inicio: '2026-07-20T07:00:00-03:00',
    fim: '2026-07-20T19:00:00-03:00',
    duracaoHoras: 12,
    valorBruto,
    tipoSolicitacao: 'demanda_aberta',
    modoEscala: 'livre',
    status,
    ...derivarStatusVisual(status),
    profissional: profissional
      ? {
          id: 'e8e8409f-39c7-5d8b-9f87-71f74f28ed82',
          nome: 'Profissional Teste',
          categoria: 'cuidador',
          favorito: true,
          jaAtendeu: false,
          origem: 'plataforma',
        }
      : null,
    financeiro: { status: financeiro, valor: valorBruto },
  });
}

describe('regras do calendario', () => {
  it('deriva estados visuais e financeiros sem inventar confirmacao', () => {
    expect(derivarStatusVisual('vago')).toMatchObject({ statusVisual: 'vago' });
    expect(derivarStatusVisual('interesse_manifestado')).toMatchObject({
      statusVisual: 'aguardando_resposta',
    });
    expect(derivarStatusVisual('agendado')).toEqual({
      statusVisual: 'confirmado',
      pendencia: null,
    });
    expect(derivarStatusFinanceiro('CONFIRMED')).toBe('pago');
    expect(derivarStatusFinanceiro('REFUNDED')).toBe('estornado');
    expect(derivarStatusFinanceiro()).toBe('nao_gerado');
  });

  it('agrega horas, vagas, pagamentos e previsao por profissional', () => {
    const resumo = agregarResumoCalendario([
      plantao('agendado', 300, 'pago'),
      plantao('vago', 240, 'nao_gerado', false),
      plantao('cancelado', 180, 'estornado'),
    ]);
    expect(resumo).toMatchObject({
      quantidadePlantoes: 2,
      quantidadeVagos: 1,
      quantidadeConfirmados: 1,
      totalHoras: 24,
      horasConfirmadas: 12,
      valorPrevisto: 540,
      valorPago: 300,
      valorEstornado: 180,
    });
    expect(resumo.porProfissional).toEqual([
      expect.objectContaining({ nome: 'Profissional Teste', valorPrevisto: 300 }),
    ]);
  });
});
