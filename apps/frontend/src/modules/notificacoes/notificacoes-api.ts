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
  WebPushSubscriptionBody,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';

export async function listarNotificacoes(lida?: boolean) {
  const { data } = await api.get<{ data: Notificacao[] }>('/notificacoes', {
    params: lida === undefined ? undefined : { lida },
  });
  return data.data;
}
export async function marcarNotificacaoLida(id: string) {
  await api.patch(`/notificacoes/${id}/marcar-lida`);
}
export async function marcarTodasLidas() {
  await api.patch('/notificacoes/marcar-todas-lidas');
}
export async function obterPreferenciasNotificacao() {
  const { data } = await api.get<{ data: PreferenciasNotificacao }>('/preferencias-notificacao');
  return data.data;
}
export async function atualizarPreferenciasNotificacao(input: AtualizarPreferenciasNotificacao) {
  const { data } = await api.put<{ data: PreferenciasNotificacao }>(
    '/preferencias-notificacao',
    input,
  );
  return data.data;
}
export async function inscreverWebPush(input: WebPushSubscriptionBody) {
  const { data } = await api.post<{ data: { id: string } }>('/web-push/inscrever', input);
  return data.data;
}
export async function listarContatosExternos() {
  const { data } = await api.get<{ data: ContatoExterno[] }>('/contatos-externos');
  return data.data;
}
export async function criarContatoExterno(input: CriarContatoExternoBody) {
  const { data } = await api.post<{ data: ContatoExterno }>('/contatos-externos', input);
  return data.data;
}
export async function excluirContatoExterno(id: string) {
  await api.delete(`/contatos-externos/${id}`);
}
export async function listarAcessosExternos() {
  const { data } = await api.get<{ data: AcessoExterno[] }>('/acessos-externos');
  return data.data;
}
export async function criarAcessoExterno(input: CriarAcessoExternoBody) {
  const { data } = await api.post<{ data: ConviteAcessoExterno }>('/acessos-externos', input);
  return data.data;
}
export async function revogarAcessoExterno(id: string) {
  await api.patch(`/acessos-externos/${id}/revogar`);
}
export async function abrirAcessoExterno(input: AcessoExternoCredenciaisBody) {
  const { data } = await api.post<{ data: SessaoAcessoExterno }>('/acesso-externo/abrir', input);
  return data.data;
}
export async function registrarOrientacaoExterna(input: OrientacaoExternaBody) {
  const { data } = await api.post<{ data: { id: string } }>('/acesso-externo/orientacoes', input);
  return data.data;
}
