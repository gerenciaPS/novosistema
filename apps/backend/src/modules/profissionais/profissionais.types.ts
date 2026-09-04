import type {
  BuscaProfissionaisQuery,
  BuscaProfissionaisResponse,
  ProfissionalPublico,
  Usuario,
} from '@quero-cuidar/shared';

export interface ProfissionaisServiceContract {
  buscar: (
    usuario: Usuario,
    accessToken: string,
    filtros: BuscaProfissionaisQuery,
  ) => Promise<BuscaProfissionaisResponse>;
  detalhar: (
    usuario: Usuario,
    accessToken: string,
    profissionalId: string,
  ) => Promise<{ profissional: ProfissionalPublico; favorito: boolean }>;
  listarFavoritos: (usuario: Usuario, accessToken: string) => Promise<ProfissionalPublico[]>;
  favoritar: (usuario: Usuario, accessToken: string, profissionalId: string) => Promise<void>;
  desfavoritar: (usuario: Usuario, accessToken: string, profissionalId: string) => Promise<void>;
}
