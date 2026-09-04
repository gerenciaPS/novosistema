import type {
  AtualizarProntuarioCompletoBody,
  AnexoProntuario,
  AnexoProntuarioUploadTicket,
  ConfirmarAnexoProntuarioBody,
  ProntuarioCompleto,
  SolicitarAnexoProntuarioBody,
  SalvarTemplateProntuarioBody,
  TemplateProntuario,
  Usuario,
} from '@quero-cuidar/shared';

export interface ProntuariosServiceContract {
  buscarTemplate: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
  ) => Promise<TemplateProntuario | null>;
  salvarTemplate: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: SalvarTemplateProntuarioBody,
  ) => Promise<TemplateProntuario>;
  removerTemplate: (usuario: Usuario, accessToken: string, pacienteId: string) => Promise<void>;
  buscarPorPlantao: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
  ) => Promise<ProntuarioCompleto>;
  buscarPorId: (
    usuario: Usuario,
    accessToken: string,
    prontuarioId: string,
  ) => Promise<ProntuarioCompleto>;
  atualizar: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: AtualizarProntuarioCompletoBody,
  ) => Promise<ProntuarioCompleto>;
  listarHistorico: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
  ) => Promise<ProntuarioCompleto[]>;
  listarAnexos: (
    usuario: Usuario,
    accessToken: string,
    prontuarioId: string,
  ) => Promise<AnexoProntuario[]>;
  solicitarUploadAnexo: (
    usuario: Usuario,
    accessToken: string,
    prontuarioId: string,
    input: SolicitarAnexoProntuarioBody,
  ) => Promise<AnexoProntuarioUploadTicket>;
  confirmarAnexo: (
    usuario: Usuario,
    accessToken: string,
    prontuarioId: string,
    input: ConfirmarAnexoProntuarioBody,
  ) => Promise<AnexoProntuario>;
  removerAnexo: (
    usuario: Usuario,
    accessToken: string,
    prontuarioId: string,
    anexoId: string,
  ) => Promise<void>;
}
