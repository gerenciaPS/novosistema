import { describe, expect, it } from 'vitest';

import {
  AcessoExternoCredenciaisBodySchema,
  CriarAcessoExternoBodySchema,
  CriarContatoExternoBodySchema,
  NotificacoesQuerySchema,
  PreferenciasNotificacaoSchema,
  TipoNotificacaoSchema,
} from './notificacao';

describe('schemas de notificacoes', () => {
  it('converte o filtro de leitura da query', () => {
    expect(NotificacoesQuerySchema.parse({ lida: 'false' })).toEqual({ lida: false });
  });

  it('valida telefone internacional e credenciais temporarias', () => {
    expect(
      CriarContatoExternoBodySchema.parse({ nome: 'Ana', telefone: '+5531999999999' }),
    ).toMatchObject({ receberCheckin: true, receberIntercorrencia: true });
    expect(() => CriarContatoExternoBodySchema.parse({ nome: 'Ana', telefone: '123' })).toThrow();
    expect(() =>
      AcessoExternoCredenciaisBodySchema.parse({ token: 'curto', senha: '123' }),
    ).toThrow();
  });

  it('exige expiracao futura no convite externo', () => {
    expect(() =>
      CriarAcessoExternoBodySchema.parse({
        pacienteId: '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816',
        nome: 'Dra. Ana',
        email: 'ana@example.com',
        especialidade: 'Fisioterapia',
        permissao: 'leitura',
        expiraEm: '2020-01-01T00:00:00.000Z',
      }),
    ).toThrow('A expiracao deve estar no futuro.');
  });

  it('valida o opt-in e o horario inteiro do resumo diario', () => {
    expect(
      PreferenciasNotificacaoSchema.parse({
        push: true,
        email: true,
        whatsapp: false,
        resumoDiarioEmail: true,
        horarioResumo: 8,
        tiposSilenciados: [],
      }),
    ).toMatchObject({ resumoDiarioEmail: true, horarioResumo: 8 });
    expect(() =>
      PreferenciasNotificacaoSchema.parse({
        push: true,
        email: true,
        whatsapp: false,
        resumoDiarioEmail: true,
        horarioResumo: 24,
        tiposSilenciados: [],
      }),
    ).toThrow();
  });

  it('reconhece eventos automaticos de expiracao e recompra', () => {
    expect(TipoNotificacaoSchema.parse('plantao_expirado')).toBe('plantao_expirado');
    expect(TipoNotificacaoSchema.parse('lembrete_recompra')).toBe('lembrete_recompra');
    expect(TipoNotificacaoSchema.parse('reagendamento_solicitado')).toBe(
      'reagendamento_solicitado',
    );
    expect(TipoNotificacaoSchema.parse('recorrencia_aceita')).toBe('recorrencia_aceita');
    expect(TipoNotificacaoSchema.parse('presenca_excepcional_expirada')).toBe(
      'presenca_excepcional_expirada',
    );
  });
});
