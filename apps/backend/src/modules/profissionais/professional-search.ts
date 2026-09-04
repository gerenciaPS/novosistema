import type { ProfissionalPublico } from '@quero-cuidar/shared';
import { createHash } from 'node:crypto';

export function codigoPublicoProfissional(usuarioId: string) {
  const digest = createHash('sha256').update(usuarioId).digest('hex').slice(0, 8).toUpperCase();
  return `QC-${digest}`;
}

function normalizeSearch(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR');
}

export function correspondeAoTermo(profissional: ProfissionalPublico, termo?: string) {
  if (!termo) return true;
  const query = normalizeSearch(termo);
  return [
    profissional.nomeCompleto,
    profissional.codigoPublico,
    profissional.profissao,
    profissional.especialidade ?? '',
  ].some((value) => normalizeSearch(value).includes(query));
}
