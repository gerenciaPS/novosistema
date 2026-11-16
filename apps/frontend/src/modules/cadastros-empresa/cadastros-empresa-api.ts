import type {
  ClienteAssistidoEmpresa,
  ClienteAssistidoEmpresaInput,
  FamiliaEmpresa,
  FamiliaEmpresaInput,
  ListarCadastrosEmpresaQuery,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';

export async function listarFamiliasEmpresa(query: ListarCadastrosEmpresaQuery = { busca: '' }) {
  const { data } = await api.get<{ data: FamiliaEmpresa[] }>('/cadastros-empresa/familias', {
    params: query,
  });
  return data.data;
}

export async function salvarFamiliaEmpresa(input: FamiliaEmpresaInput, id?: string) {
  const response = id
    ? await api.patch<{ data: FamiliaEmpresa }>(`/cadastros-empresa/familias/${id}`, input)
    : await api.post<{ data: FamiliaEmpresa }>('/cadastros-empresa/familias', input);
  return response.data.data;
}

export async function listarClientesEmpresa(query: ListarCadastrosEmpresaQuery = { busca: '' }) {
  const { data } = await api.get<{ data: ClienteAssistidoEmpresa[] }>(
    '/cadastros-empresa/clientes',
    { params: query },
  );
  return data.data;
}

export async function salvarClienteEmpresa(input: ClienteAssistidoEmpresaInput, id?: string) {
  const response = id
    ? await api.patch<{ data: ClienteAssistidoEmpresa }>(`/cadastros-empresa/clientes/${id}`, input)
    : await api.post<{ data: ClienteAssistidoEmpresa }>('/cadastros-empresa/clientes', input);
  return response.data.data;
}
