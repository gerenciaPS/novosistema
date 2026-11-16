import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck, Plus, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';

import { listarProfissionaisEmpresa } from '@/modules/admissoes/admissoes-api';

export function ProfissionaisEmpresaTab() {
  const query = useQuery({
    queryKey: ['admissoes', 'profissionais', 'gestao-escala'],
    queryFn: () => listarProfissionaisEmpresa({ busca: '' }),
  });
  return (
    <section className="scale-approved-card grid gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--scale-teal)]">
            <ClipboardCheck className="size-5" /> Profissionais da empresa
          </h2>
          <p className="mt-1 text-xs text-[var(--scale-ink-soft)]">
            Entrevistados presencialmente, administrados pela empresa e ainda sem login próprio.
          </p>
        </div>
        <Link className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-[var(--scale-teal)] px-4 text-xs font-semibold text-white" to="/empresa/profissionais/nova-entrevista">
          <Plus className="size-4" /> Nova entrevista
        </Link>
      </header>
      {query.isLoading && <p className="text-sm text-[var(--scale-ink-soft)]">Carregando cadastros…</p>}
      {query.isError && (
        <p className="rounded-lg bg-[var(--scale-red-soft)] p-3 text-sm text-[var(--scale-red)]">
          Esta aba é restrita à administração e às supervisoras de enfermagem.
        </p>
      )}
      {query.data?.length === 0 && <p className="rounded-lg border border-dashed border-[var(--scale-border)] p-5 text-sm text-[var(--scale-ink-soft)]">Nenhum profissional interno cadastrado.</p>}
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {query.data?.map((item) => (
          <Link className="flex items-start gap-3 rounded-lg border border-[var(--scale-border)] p-3 hover:border-[var(--scale-teal)]" key={item.id} to={`/empresa/entrevistas/${item.entrevistaId}`}>
            {item.fotoUrl ? <img alt="" className="size-10 rounded-full object-cover" src={item.fotoUrl} /> : <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--scale-teal-soft)] text-[var(--scale-teal)]"><UserRound className="size-4" /></span>}
            <span className="min-w-0"><strong className="block truncate text-sm">{item.nomeCompleto || 'Rascunho sem nome'}</strong><span className="mt-1 block text-xs text-[var(--scale-ink-soft)]">{item.categoria} · {item.status}</span><span className="mt-1 block text-[11px] text-[var(--scale-ink-soft)]">Login: {item.possuiLogin ? 'vinculado' : 'não criado'}</span></span>
          </Link>
        ))}
      </div>
      <Link className="text-sm font-semibold text-[var(--scale-teal)] underline" to="/empresa/profissionais">Abrir cadastro empresarial completo</Link>
    </section>
  );
}
