import type {
  AtribuicaoMensalResultado,
  AtribuirPlantoesMensaisBody,
  CancelarPlantaoMensalBody,
  AtualizarCompartilhamentoGestorBody,
  AtualizarPagadorEmpresaBody,
  AuditoriaGestaoQuery,
  AceiteRiscoSemanal,
  CasaGestaoMensal,
  ConvidarGestorEscalaBody,
  ConviteGestorEscala,
  ConviteGestorCriado,
  CriarConviteGestorBody,
  CriarEspacoExtraBody,
  EditarEspacoMensalBody,
  EspacoGestaoMensal,
  HistoricoEspacoGestao,
  EspacoFechamentoMes,
  FechamentoMesQuery,
  CriarVinculoGestorBody,
  DisponibilidadeRegistrada,
  PagadorEscala,
  RegistrarDisponibilidadeBody,
  RegistroAuditoriaGestao,
  SemanaGestaoEscala,
  SemanaGestaoQuery,
  SalvarConfiguracaoCasaBody,
  Usuario,
  VinculoGestorFamilia,
  VincularGestorPacienteBody,
} from '@quero-cuidar/shared';

export interface GestaoEscalaServiceContract {
  listarCasasMensais: (usuario: Usuario, accessToken: string) => Promise<CasaGestaoMensal[]>;
  salvarConfiguracaoCasa: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: SalvarConfiguracaoCasaBody,
  ) => Promise<{ id: string }>;
  gerarCompetencia: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    mes: string,
  ) => Promise<{ id: string }>;
  listarEspacosMensais: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    mes: string,
  ) => Promise<EspacoGestaoMensal[]>;
  publicarCompetencia: (
    usuario: Usuario,
    accessToken: string,
    competenciaId: string,
  ) => Promise<{ id: string }>;
  criarEspacoExtra: (
    usuario: Usuario,
    accessToken: string,
    competenciaId: string,
    input: CriarEspacoExtraBody,
  ) => Promise<{ id: string }>;
  atribuirPlantoesMensais: (
    usuario: Usuario,
    accessToken: string,
    input: AtribuirPlantoesMensaisBody,
  ) => Promise<AtribuicaoMensalResultado>;
  editarEspacoMensal: (
    usuario: Usuario,
    accessToken: string,
    espacoId: string,
    input: EditarEspacoMensalBody,
  ) => Promise<{ id: string }>;
  cancelarPlantaoMensal: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: CancelarPlantaoMensalBody,
  ) => Promise<{ id: string }>;
  listarHistoricoEspaco: (
    usuario: Usuario,
    accessToken: string,
    espacoId: string,
  ) => Promise<HistoricoEspacoGestao[]>;
  vincularGestorPaciente: (
    usuario: Usuario,
    accessToken: string,
    input: VincularGestorPacienteBody,
  ) => Promise<{ id: string }>;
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
  revogarVinculo: (usuario: Usuario, accessToken: string, vinculoId: string) => Promise<void>;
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
