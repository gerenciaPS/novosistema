import { describe, expect, it } from 'vitest';

import {
  AtualizarMaterialBodySchema,
  CriarMaterialBodySchema,
  SolicitarFotoMaterialBodySchema,
} from './material';

const material = {
  nome: 'Fralda geriatrica G',
  categoria: 'fralda',
  quantidade: 40,
  unidade: 'unidade',
  dataCompra: '2026-07-20',
  validade: '2027-01-01',
};

describe('schemas de materiais', () => {
  it('aceita um cadastro coerente', () => {
    expect(CriarMaterialBodySchema.parse(material)).toMatchObject(material);
  });

  it('rejeita data inexistente e validade anterior a compra', () => {
    expect(() =>
      CriarMaterialBodySchema.parse({ ...material, dataCompra: '2026-02-30' }),
    ).toThrow();
    expect(() => CriarMaterialBodySchema.parse({ ...material, validade: '2026-07-19' })).toThrow();
  });

  it('exige ao menos um campo na atualizacao', () => {
    expect(() => AtualizarMaterialBodySchema.parse({})).toThrow();
    expect(AtualizarMaterialBodySchema.parse({ quantidade: '20' })).toEqual({ quantidade: 20 });
  });

  it('aceita somente fotos seguras de ate 5 MB', () => {
    expect(
      SolicitarFotoMaterialBodySchema.parse({ mimeType: 'image/webp', tamanhoBytes: 1024 }),
    ).toEqual({ mimeType: 'image/webp', tamanhoBytes: 1024 });
    expect(
      SolicitarFotoMaterialBodySchema.safeParse({
        mimeType: 'image/svg+xml',
        tamanhoBytes: 1024,
      }).success,
    ).toBe(false);
  });

  it('exige intervalo e proxima data juntos na recompra recorrente', () => {
    expect(
      CriarMaterialBodySchema.parse({
        ...material,
        recompraIntervaloDias: 30,
        proximaRecompraEm: '2026-08-20',
      }),
    ).toMatchObject({ recompraIntervaloDias: 30, proximaRecompraEm: '2026-08-20' });
    expect(() => CriarMaterialBodySchema.parse({ ...material, recompraIntervaloDias: 30 })).toThrow(
      'Informe o intervalo e a proxima data da recompra.',
    );
    expect(
      AtualizarMaterialBodySchema.parse({
        recompraIntervaloDias: null,
        proximaRecompraEm: null,
      }),
    ).toEqual({ recompraIntervaloDias: null, proximaRecompraEm: null });
  });
});
