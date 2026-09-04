import type {
  AtualizarPacienteBody,
  CriarPacienteBody,
  CriarMedicaoPacienteBody,
  MedicaoPaciente,
  Paciente,
  SolicitarFotoPacienteBody,
  SolicitarTransferenciaPacienteBody,
  TransferenciaPaciente,
  Usuario,
} from '@quero-cuidar/shared';

export interface PacientesServiceContract {
  listarTransferencias: (usuario: Usuario, accessToken: string) => Promise<TransferenciaPaciente[]>;
  solicitarTransferencia: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: SolicitarTransferenciaPacienteBody,
  ) => Promise<TransferenciaPaciente>;
  responderTransferencia: (
    usuario: Usuario,
    accessToken: string,
    transferenciaId: string,
    aceitar: boolean,
  ) => Promise<TransferenciaPaciente>;
  cancelarTransferencia: (
    usuario: Usuario,
    accessToken: string,
    transferenciaId: string,
  ) => Promise<TransferenciaPaciente>;
  criar: (usuario: Usuario, accessToken: string, input: CriarPacienteBody) => Promise<Paciente>;
  listar: (usuario: Usuario, accessToken: string) => Promise<Paciente[]>;
  buscar: (usuario: Usuario, accessToken: string, pacienteId: string) => Promise<Paciente>;
  atualizar: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: AtualizarPacienteBody,
  ) => Promise<Paciente>;
  excluir: (usuario: Usuario, accessToken: string, pacienteId: string) => Promise<void>;
  solicitarUploadFoto: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: SolicitarFotoPacienteBody,
  ) => Promise<{ bucket: 'fotos-pacientes'; path: string; token: string }>;
  confirmarFoto: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: SolicitarFotoPacienteBody & { path: string },
  ) => Promise<Paciente>;
  removerFoto: (usuario: Usuario, accessToken: string, pacienteId: string) => Promise<Paciente>;
  listarMedicoes: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
  ) => Promise<MedicaoPaciente[]>;
  criarMedicao: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: CriarMedicaoPacienteBody,
  ) => Promise<MedicaoPaciente>;
  excluirMedicao: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    medicaoId: string,
  ) => Promise<void>;
}
