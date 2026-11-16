import { useQuery } from '@tanstack/react-query';
import type {
  CategoriaProfissionalEmpresaSchema,
  ListarProfissionaisEmpresaQuery,
  StatusProfissionalEmpresa,
} from '@quero-cuidar/shared';
import type { z } from 'zod';
import { ClipboardList, Plus, Search, ShieldCheck, UserRound } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { listarProfissionaisEmpresa, verificarAcessoAdmissoes } from './admissoes-api';

type Categoria = z.infer<typeof CategoriaProfissionalEmpresaSchema>;

const statusLabels: Record<StatusProfissionalEmpresa, string> = {
  entrevistado: 'Entrevistado',
  aprovado: 'Aprovado',
  em_espera: 'Em espera',
  reprovado: 'Reprovado',
  ativo_escala: 'Ativo na escala',
  inativo: 'Inativo',
};

const categoryLabels: Record<Categoria, string> = {
  cuidador: 'Cuidador',
  tecnico: 'Técnico de enfermagem',
  enfermeiro: 'Enfermeiro',
};

function maskCpf(value: string) {
  return value.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

export function ProfissionaisEmpresaPage() {
  const [filters, setFilters] = useState<ListarProfissionaisEmpresaQuery>({ busca: '' });
  const access = useQuery({ queryKey: ['admissoes', 'acesso'], queryFn: verificarAcessoAdmissoes });
  const professionals = useQuery({
    queryKey: ['admissoes', 'profissionais', filters],
    queryFn: () => listarProfissionaisEmpresa(filters),
    enabled: access.isSuccess,
  });

  if (access.isLoading) return <p className="p-6">Verificando acesso…</p>;
  if (access.isError) {
    return (
      <section className="mx-auto max-w-2xl rounded-xl border border-danger/30 bg-bg-elevated p-6">
        <h2 className="text-lg font-semibold text-danger">Acesso restrito</h2>
        <p className="mt-2 text-sm text-text-muted">
          Esta área contém dados de entrevista e está disponível somente para administração e
          supervisoras de enfermagem.
        </p>
      </section>
    );
  }

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-primary">
            <ShieldCheck className="size-5" />
            <span className="text-xs font-semibold uppercase tracking-wide">Área empresarial</span>
          </div>
          <h2 className="mt-1 text-2xl font-semibold text-primary">Profissionais da empresa</h2>
          <p className="mt-1 text-sm text-text-muted">
            Cadastros presenciais gerenciados pela administração e supervisão de enfermagem.
          </p>
        </div>
        <Button asChild>
          <Link to="/empresa/profissionais/nova-entrevista">
            <Plus className="size-4" /> Nova entrevista
          </Link>
        </Button>
      </header>

      <section className="rounded-xl border border-border bg-bg-elevated p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <label className="relative md:col-span-2">
            <span className="sr-only">Buscar</span>
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
            <input
              className="min-h-10 w-full rounded-lg border border-border bg-bg-elevated pl-9 pr-3 text-sm"
              placeholder="Buscar por nome, CPF ou telefone"
              value={filters.busca}
              onChange={(event) => setFilters((current) => ({ ...current, busca: event.target.value }))}
            />
          </label>
          <select
            aria-label="Filtrar por status"
            className="min-h-10 rounded-lg border border-border bg-bg-elevated px-3 text-sm"
            value={filters.status ?? ''}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                status: (event.target.value || undefined) as StatusProfissionalEmpresa | undefined,
              }))
            }
          >
            <option value="">Todos os status</option>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <select
            aria-label="Filtrar por categoria"
            className="min-h-10 rounded-lg border border-border bg-bg-elevated px-3 text-sm"
            value={filters.categoria ?? ''}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                categoria: (event.target.value || undefined) as Categoria | undefined,
              }))
            }
          >
            <option value="">Todas as categorias</option>
            {Object.entries(categoryLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-text-muted">
          {([
            ['cursoCuidador', 'Curso de cuidador'],
            ['tecnicoEnfermagem', 'Técnico de enfermagem'],
            ['habilitacao', 'Habilitação'],
          ] as const).map(([key, label]) => (
            <label className="flex items-center gap-2" key={key}>
              <input
                checked={filters[key as keyof ListarProfissionaisEmpresaQuery] === true}
                type="checkbox"
                onChange={(event) =>
                  setFilters((current) => ({ ...current, [key]: event.target.checked || undefined }))
                }
              />
              {label}
            </label>
          ))}
        </div>
      </section>

      {professionals.isLoading && <p className="text-sm text-text-muted">Carregando profissionais…</p>}
      {professionals.isError && (
        <p className="rounded-lg border border-danger/30 p-4 text-sm text-danger">
          Não foi possível carregar os cadastros.
        </p>
      )}
      {professionals.data?.length === 0 && (
        <section className="rounded-xl border border-dashed border-border bg-bg-elevated p-10 text-center">
          <ClipboardList className="mx-auto size-9 text-text-muted" />
          <h3 className="mt-3 font-semibold">Nenhum profissional encontrado</h3>
          <p className="mt-1 text-sm text-text-muted">Ajuste os filtros ou inicie uma entrevista.</p>
        </section>
      )}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {professionals.data?.map((professional) => (
          <Link
            className="rounded-xl border border-border bg-bg-elevated p-4 transition-colors hover:border-primary"
            key={professional.id}
            to={professional.entrevistaId ? `/empresa/entrevistas/${professional.entrevistaId}` : '#'}
          >
            <div className="flex items-start gap-3">
              {professional.fotoUrl ? (
                <img alt="" className="size-11 shrink-0 rounded-full object-cover" src={professional.fotoUrl} />
              ) : (
                <div className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-100 text-primary">
                  <UserRound className="size-5" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-semibold">{professional.nomeCompleto || 'Rascunho sem nome'}</h3>
                <p className="mt-0.5 text-xs text-text-muted">
                  {categoryLabels[professional.categoria]} · {maskCpf(professional.cpf)}
                </p>
              </div>
              <span className="rounded-full bg-primary-100 px-2 py-1 text-[11px] font-semibold text-primary">
                {statusLabels[professional.status]}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              <span><strong>Vínculo:</strong> {professional.vinculo.toUpperCase()}</span>
              <span><strong>Turno:</strong> {professional.turnoInteresse === 'nao' || !professional.turnoInteresse ? 'Não informado' : professional.turnoInteresse}</span>
              <span><strong>Login:</strong> {professional.possuiLogin ? 'Vinculado' : 'Ainda não'}</span>
              <span><strong>Ficha:</strong> {professional.entrevistaSituacao ?? '—'}</span>
              <span className="col-span-2"><strong>Entrevista:</strong> {new Date(`${professional.dataEntrevista}T12:00:00`).toLocaleDateString('pt-BR')} · {professional.entrevistadorNome}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
