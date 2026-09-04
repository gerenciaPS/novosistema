import type { SemanaGestaoEscala } from '@quero-cuidar/shared';
import { describe, expect, it } from 'vitest';

import { filterGridRows } from './SemanaGestaoGrid';

const semana = {
  inicio: '2026-08-03',
  fim: '2026-08-09',
  visao: 'profissional',
  profissionais: [
    { id: 'prof-b', nome: 'Bruna', categoria: 'cuidador' },
    { id: 'prof-a', nome: 'Ana', categoria: 'enfermeiro' },
  ],
  pagadores: [
    { id: 'pag-b', nome: 'Zilda', tipo: 'familia', documento: null, documentoCadastrado: false, familiaId: null, status: 'ativo' },
    { id: 'pag-a', nome: 'Empresa', tipo: 'empresa', documento: null, documentoCadastrado: false, familiaId: null, status: 'ativo' },
  ],
  plantoes: [],
  espacos: [],
} as SemanaGestaoEscala;

describe('filterGridRows', () => {
  it('mostra todos em ordem alfabetica quando nao ha selecao', () => {
    expect(filterGridRows(semana, 'profissional', []).map((item) => item.nome)).toEqual(['Ana', 'Bruna']);
  });

  it('aceita selecao multipla de cuidadores', () => {
    expect(filterGridRows(semana, 'profissional', ['prof-b', 'prof-a']).map((item) => item.id)).toEqual(['prof-a', 'prof-b']);
  });

  it('reagrupa por pagador independentemente da visao recebida da consulta', () => {
    expect(filterGridRows(semana, 'pagador', ['pag-b']).map((item) => item.id)).toEqual(['pag-b']);
  });
});
