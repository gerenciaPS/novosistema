import type {
  AtualizarProntuarioMinimoBody,
  EventoPresenca,
  ProntuarioMinimo,
  RegistrarCheckoutBody,
  RegistrarPresencaBody,
  SolicitarCheckoutExcepcionalBody,
  SolicitarPresencaExcepcionalBody,
  SolicitarUploadPresencaBody,
  SolicitacaoPresencaExcepcional,
  TipoPresenca,
  UploadPresencaTicket,
  Usuario,
} from '@quero-cuidar/shared';

export interface PresencaServiceContract {
  solicitarUpload: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: SolicitarUploadPresencaBody,
  ) => Promise<UploadPresencaTicket>;
  registrarCheckin: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: RegistrarPresencaBody,
  ) => Promise<EventoPresenca>;
  registrarCheckout: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: RegistrarCheckoutBody,
  ) => Promise<EventoPresenca>;
  solicitarExcecao: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    tipo: 'checkin',
    input: SolicitarPresencaExcepcionalBody,
  ) => Promise<SolicitacaoPresencaExcepcional>;
  solicitarExcecaoCheckout: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    tipo: 'checkout',
    input: SolicitarCheckoutExcepcionalBody,
  ) => Promise<SolicitacaoPresencaExcepcional>;
  listarEventos: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
  ) => Promise<EventoPresenca[]>;
  listarSolicitacoes: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
  ) => Promise<SolicitacaoPresencaExcepcional[]>;
  responderSolicitacao: (
    usuario: Usuario,
    accessToken: string,
    solicitacaoId: string,
    aprovar: boolean,
  ) => Promise<SolicitacaoPresencaExcepcional>;
  buscarProntuario: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
  ) => Promise<ProntuarioMinimo>;
  atualizarProntuario: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: AtualizarProntuarioMinimoBody,
  ) => Promise<ProntuarioMinimo>;
}

export interface JanelaPresenca {
  tipo: TipoPresenca;
  abreEm: Date;
  fechaEm: Date;
  dentroDaJanela: boolean;
}
