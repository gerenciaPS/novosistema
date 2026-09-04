import type {
  AtualizarCompartilhamentoGestorBody,
  AtualizarPagadorEmpresaBody,
  AuditoriaGestaoQuery,
  AceiteRiscoSemanal,
  ConvidarGestorEscalaBody,
  ConviteGestorEscala,
  ConviteGestorCriado,
  CriarConviteGestorBody,
  EspacoFechamentoMes,
  FechamentoMesQuery,
  CriarVinculoGestorBody,
  DisponibilidadeRegistrada,
  PagadorEscala,
  RegistrarDisponibilidadeBody,
  RegistroAuditoriaGestao,
  SemanaGestaoEscala,
  SemanaGestaoQuery,
  Usuario,
  VinculoGestorFamilia,
} from '@quero-cuidar/shared';

export interface GestaoEscalaServiceContract {
  convidarGestor: (
    usuario: Usuario,
    input: ConvidarGestorEscalaBody,
  ) => Promise<ConviteGestorEscala>;
  listarVinculos: (usuario: Usuario, accessToken: string) => Promise<VinculoGestorFamilia[]>;
  criarVinculo: (
    usuario: Usuario,
    accessToken: string,
    input: CriarVinculoGestorBody,
  ) => Promise<VinculoGestorFamilia>;
  revogarVinculo: (
    usuario: Usuario,
    accessToken: string,
    vinculoId: string,
  ) => Promise<void>;
  atualizarCompartilhamento: (
    usuario: Usuario,
    accessToken: string,
    vinculoId: string,
    input: AtualizarCompartilhamentoGestorBody,
  ) => Promise<VinculoGestorFamilia>;
  listarPagadores: (usuario: Usuario, accessToken: string) => Promise<PagadorEscala[]>;
  atualizarPagadorEmpresa: (
    usuario: Usuario,
    accessToken: string,
    input: AtualizarPagadorEmpresaBody,
  ) => Promise<PagadorEscala>;
  buscarSemana: (
    usuario: Usuario,
    accessToken: string,
    query: SemanaGestaoQuery,
  ) => Promise<SemanaGestaoEscala>;
  criarConvite: (
    usuario: Usuario,
    accessToken: string,
    input: CriarConviteGestorBody,
  ) => Promise<ConviteGestorCriado>;
  buscarFechamentoMes: (
    usuario: Usuario,
    accessToken: string,
    query: FechamentoMesQuery,
  ) => Promise<EspacoFechamentoMes[]>;
  atualizarNecessidade: (
    usuario: Usuario,
    accessToken: string,
    espacoId: string,
    necessario: boolean,
  ) => Promise<{ id: string }>;
  registrarDisponibilidade: (
    usuario: Usuario,
    accessToken: string,
    input: RegistrarDisponibilidadeBody,
  ) => Promise<DisponibilidadeRegistrada>;
  listarAuditoria: (
    usuario: Usuario,
    accessToken: string,
    query: AuditoriaGestaoQuery,
  ) => Promise<RegistroAuditoriaGestao[]>;
  confirmarRiscoSemanal: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
  ) => Promise<AceiteRiscoSemanal>;
}
