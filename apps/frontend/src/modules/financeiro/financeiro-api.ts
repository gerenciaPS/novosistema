import type {
  ExtratoFinanceiroItem,
  ProjecaoSemanal,
  ResumoFinanceiroFamilia,
  ResumoFinanceiroProfissional,
} from '@quero-cuidar/shared';

import { api } from '@/lib/api';

export async function buscarResumoFamilia(mes: string) {
  const { data } = await api.get<{ data: ResumoFinanceiroFamilia }>('/financeiro/familia/resumo', {
    params: { mes },
  });
  return data.data;
}

export async function buscarExtratoFamilia(mes: string) {
  const { data } = await api.get<{ data: ExtratoFinanceiroItem[] }>('/financeiro/familia/extrato', {
    params: { mes },
  });
  return data.data;
}

export async function buscarResumoProfissional(mes: string) {
  const { data } = await api.get<{ data: ResumoFinanceiroProfissional }>(
    '/financeiro/profissional/resumo',
    { params: { mes } },
  );
  return data.data;
}

export async function buscarExtratoProfissional(mes: string) {
  const { data } = await api.get<{ data: ExtratoFinanceiroItem[] }>(
    '/financeiro/profissional/extrato',
    { params: { mes } },
  );
  return data.data;
}

export async function buscarProjecaoSemanal() {
  const { data } = await api.get<{ data: ProjecaoSemanal }>(
    '/financeiro/profissional/projecao-semana',
  );
  return data.data;
}
