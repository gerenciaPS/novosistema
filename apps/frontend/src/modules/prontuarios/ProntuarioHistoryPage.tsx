import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ClipboardList } from 'lucide-react';
import { Link, Navigate, useParams } from 'react-router-dom';

import { getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import { listarHistoricoProntuarios } from './prontuarios-api';

export function ProntuarioHistoryPage() {
  const { id } = useParams();
  const usuario = useAuthStore((state) => state.usuario);
  const query = useQuery({
    queryKey: ['pacientes', id, 'prontuarios'],
    queryFn: () => listarHistoricoProntuarios(id!),
    enabled: Boolean(id),
  });
  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo !== 'familia') return <Navigate replace to="/painel" />;
  if (!id) return <Navigate replace to="/pacientes" />;
  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      <header className="grid gap-2 border-b border-border pb-5">
        <Link
          className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
          to={`/pacientes/${id}`}
        >
          <ArrowLeft className="size-4" />
          Voltar ao cadastro
        </Link>
        <p className="text-sm font-medium uppercase text-primary">Acompanhamento</p>
        <h2 className="text-3xl font-semibold">Historico de prontuarios</h2>
        <p className="text-text-muted">
          Registros dos plantoes em ordem cronologica, assinados ou ainda em andamento.
        </p>
      </header>
      {query.isLoading ? <p className="text-text-muted">Carregando historico...</p> : null}
      {query.error ? (
        <p className="text-danger" role="alert">
          {getApiErrorMessage(query.error, 'Nao foi possivel carregar o historico.')}
        </p>
      ) : null}
      {query.data?.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-lg border border-dashed border-border p-10 text-center">
          <ClipboardList className="size-8 text-text-muted" />
          <h3 className="font-semibold">Nenhum prontuario disponivel</h3>
          <p className="text-sm text-text-muted">
            O primeiro registro aparece depois do check-in de um plantao.
          </p>
        </div>
      ) : null}
      <div className="grid gap-3">
        {query.data?.map((item) => (
          <Link
            className="grid gap-2 rounded-lg border border-border p-4 transition hover:border-primary"
            key={item.id}
            to={`/plantoes/${item.plantaoId}/prontuario`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{new Date(item.criadoEm).toLocaleString('pt-BR')}</strong>
              <span
                className={`rounded-full px-2 py-1 text-xs ${item.status === 'finalizado' ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'}`}
              >
                {item.status === 'finalizado' ? 'Assinado' : 'Em andamento'}
              </span>
            </div>
            <p className="text-sm text-text-muted">
              Profissional: {item.profissionalNome ?? 'Nao informado'} · {item.tipo.toUpperCase()}
            </p>
            <p className="line-clamp-2 text-sm">
              {item.descricaoCuidado || 'Registro ainda sem resumo.'}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
