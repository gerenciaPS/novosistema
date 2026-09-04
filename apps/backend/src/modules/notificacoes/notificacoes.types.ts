import type {
  AcessoExterno,
  AcessoExternoCredenciaisBody,
  AtualizarPreferenciasNotificacao,
  ContatoExterno,
  ConviteAcessoExterno,
  CriarAcessoExternoBody,
  CriarContatoExternoBody,
  Notificacao,
  OrientacaoExternaBody,
  PreferenciasNotificacao,
  SessaoAcessoExterno,
  Usuario,
  WebPushSubscriptionBody,
} from '@quero-cuidar/shared';

export interface NotificacoesServiceContract {
  listar: (usuario: Usuario, accessToken: string, lida?: boolean) => Promise<Notificacao[]>;
  marcarLida: (usuario: Usuario, accessToken: string, id: string) => Promise<void>;
  marcarTodasLidas: (usuario: Usuario, accessToken: string) => Promise<void>;
  obterPreferencias: (usuario: Usuario, accessToken: string) => Promise<PreferenciasNotificacao>;
  atualizarPreferencias: (
    usuario: Usuario,
    accessToken: string,
    input: AtualizarPreferenciasNotificacao,
  ) => Promise<PreferenciasNotificacao>;
  listarContatos: (usuario: Usuario, accessToken: string) => Promise<ContatoExterno[]>;
  criarContato: (
    usuario: Usuario,
    accessToken: string,
    input: CriarContatoExternoBody,
  ) => Promise<ContatoExterno>;
  excluirContato: (usuario: Usuario, accessToken: string, id: string) => Promise<void>;
  inscreverPush: (
    usuario: Usuario,
    accessToken: string,
    input: WebPushSubscriptionBody,
  ) => Promise<{ id: string }>;
  listarAcessos: (usuario: Usuario, accessToken: string) => Promise<AcessoExterno[]>;
  criarAcesso: (
    usuario: Usuario,
    accessToken: string,
    input: CriarAcessoExternoBody,
  ) => Promise<ConviteAcessoExterno>;
  revogarAcesso: (usuario: Usuario, accessToken: string, id: string) => Promise<void>;
  acessarExterno: (input: AcessoExternoCredenciaisBody) => Promise<SessaoAcessoExterno>;
  orientarExterno: (input: OrientacaoExternaBody) => Promise<{ id: string }>;
}
