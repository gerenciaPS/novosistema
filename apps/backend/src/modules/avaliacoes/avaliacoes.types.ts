import type {
  AvaliacaoPublica,
  AvaliacaoRecebida,
  CriarAvaliacaoBody,
  ReputacaoProfissional,
  ResponderAvaliacaoBody,
  Usuario,
} from '@quero-cuidar/shared';

export interface AvaliacoesServiceContract {
  criar: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: CriarAvaliacaoBody,
  ) => Promise<{ id: string }>;
  listarPublicas: (accessToken: string, profissionalId: string) => Promise<AvaliacaoPublica[]>;
  obterReputacao: (accessToken: string, profissionalId: string) => Promise<ReputacaoProfissional>;
  listarRecebidas: (accessToken: string) => Promise<AvaliacaoRecebida[]>;
  responder: (
    accessToken: string,
    avaliacaoId: string,
    input: ResponderAvaliacaoBody,
  ) => Promise<{ respondidaEm: string }>;
}
