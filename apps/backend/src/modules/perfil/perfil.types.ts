import type {
  PerfilFamilia,
  PerfilProfissional,
  PerfilStatus,
  EnderecoCep,
  SalvarPerfilFamiliaBody,
  SalvarPerfilProfissionalBody,
  SolicitarUploadPerfilBody,
  ConfirmarUploadPerfilBody,
  UploadPerfilTicket,
  DocumentoVerificacaoAdmin,
  RevisarDocumentoProfissionalBody,
  Usuario,
} from '@quero-cuidar/shared';

export interface PerfilServiceContract {
  buscarCep: (cep: string) => Promise<EnderecoCep>;
  getPerfil: (
    usuario: Usuario,
    accessToken: string,
  ) => Promise<PerfilFamilia | PerfilProfissional | null>;
  getStatus: (usuario: Usuario) => PerfilStatus;
  salvarFamilia: (
    usuario: Usuario,
    accessToken: string,
    input: SalvarPerfilFamiliaBody,
  ) => Promise<PerfilFamilia>;
  salvarProfissional: (
    usuario: Usuario,
    accessToken: string,
    input: SalvarPerfilProfissionalBody,
  ) => Promise<PerfilProfissional>;
  solicitarUpload: (
    usuario: Usuario,
    accessToken: string,
    input: SolicitarUploadPerfilBody,
  ) => Promise<UploadPerfilTicket>;
  confirmarUpload: (
    usuario: Usuario,
    accessToken: string,
    input: ConfirmarUploadPerfilBody,
  ) => Promise<PerfilProfissional>;
  listarVerificacoes: (
    usuario: Usuario,
    accessToken: string,
  ) => Promise<DocumentoVerificacaoAdmin[]>;
  revisarDocumento: (
    usuario: Usuario,
    accessToken: string,
    documentoId: string,
    input: RevisarDocumentoProfissionalBody,
  ) => Promise<{ id: string; status: RevisarDocumentoProfissionalBody['status'] }>;
}
