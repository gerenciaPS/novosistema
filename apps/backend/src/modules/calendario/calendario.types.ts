import type {
  AtivarEscalaAssistenciaBody,
  AtualizarObservacaoEspacoBody,
  AtualizarHorarioEspacoBody,
  CalendarioAssistencia,
  CalendarioQuery,
  CriarEscalaAssistenciaBody,
  DesativarEspacoBody,
  EscalaAssistencia,
  EscalarFamiliarBody,
  PreviaEscalaAssistencia,
  PreferenciaValoresCalendario,
  Usuario,
} from '@quero-cuidar/shared';

export interface CalendarioServiceContract {
  buscarPreferenciaValores: (
    usuario: Usuario,
    accessToken: string,
  ) => Promise<PreferenciaValoresCalendario>;
  atualizarPreferenciaValores: (
    usuario: Usuario,
    accessToken: string,
    input: PreferenciaValoresCalendario,
  ) => Promise<PreferenciaValoresCalendario>;
  previsualizarEscala: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: CriarEscalaAssistenciaBody,
  ) => Promise<PreviaEscalaAssistencia>;
  buscar: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    query: CalendarioQuery,
  ) => Promise<CalendarioAssistencia>;
  criarEscala: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: CriarEscalaAssistenciaBody,
  ) => Promise<EscalaAssistencia>;
  buscarEscala: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    escalaId: string,
  ) => Promise<EscalaAssistencia>;
  atualizarEscala: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    escalaId: string,
    input: CriarEscalaAssistenciaBody,
  ) => Promise<EscalaAssistencia>;
  encerrarEscala: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    escalaId: string,
  ) => Promise<{ id: string }>;
  ativarEscala: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    escalaId: string,
    input: AtivarEscalaAssistenciaBody,
  ) => Promise<EscalaAssistencia>;
  excluirEscala: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    escalaId: string,
  ) => Promise<{ id: string }>;
  escalarFamiliar: (
    usuario: Usuario,
    accessToken: string,
    espacoId: string,
    input: EscalarFamiliarBody,
  ) => Promise<{ id: string }>;
  removerFamiliar: (
    usuario: Usuario,
    accessToken: string,
    espacoId: string,
  ) => Promise<{ id: string }>;
  desativar: (
    usuario: Usuario,
    accessToken: string,
    espacoId: string,
    input: DesativarEspacoBody,
  ) => Promise<{ id: string }>;
  reativar: (usuario: Usuario, accessToken: string, espacoId: string) => Promise<{ id: string }>;
  atualizarObservacao: (
    usuario: Usuario,
    accessToken: string,
    espacoId: string,
    input: AtualizarObservacaoEspacoBody,
  ) => Promise<{ id: string }>;
  atualizarHorario: (
    usuario: Usuario,
    accessToken: string,
    espacoId: string,
    input: AtualizarHorarioEspacoBody,
  ) => Promise<{ id: string }>;
}
