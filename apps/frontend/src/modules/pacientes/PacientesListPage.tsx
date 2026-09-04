import { useQuery } from '@tanstack/react-query';
import { ChevronRight, UserPlus, UserRound, UsersRound } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import { listarPacientes } from './paciente-api';
import { PatientTransferCenter } from './PatientTransferCenter';

function idade(data: string) {
  const nascimento = new Date(`${data}T00:00:00`);
  const hoje = new Date();
  let anos = hoje.getFullYear() - nascimento.getFullYear();
  if (hoje < new Date(hoje.getFullYear(), nascimento.getMonth(), nascimento.getDate())) anos -= 1;
  return anos;
}

export function PacientesListPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const query = useQuery({ queryKey: ['pacientes'], queryFn: listarPacientes });
  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo !== 'familia') return <Navigate replace to="/painel" />;
  const error = query.error
    ? getApiErrorMessage(query.error, 'Nao foi possivel carregar os clientes assistidos.')
    : undefined;

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium uppercase text-primary">Familia</p>
          <h2 className="mt-2 text-3xl font-semibold leading-tight">Clientes assistidos</h2>
          <p className="mt-2 text-text-muted">
            Pessoas que recebem o cuidado e possuem prontuario na plataforma.
          </p>
        </div>
        <Button asChild>
          <Link to="/pacientes/novo">
            <UserPlus aria-hidden="true" className="size-4" />
            Cadastrar pessoa
          </Link>
        </Button>
      </header>
      <PatientTransferCenter />
      {error && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {error}
        </p>
      )}
      {query.isLoading && <p className="text-text-muted">Carregando cadastros...</p>}
      {!query.isLoading && query.data?.length === 0 && (
        <section className="grid justify-items-start gap-4 border-y border-border py-8">
          <UsersRound aria-hidden="true" className="size-8 text-primary" />
          <div>
            <h3 className="font-semibold">Nenhum cliente assistido cadastrado</h3>
            <p className="mt-1 text-sm text-text-muted">
              Cadastre a primeira pessoa para liberar os proximos fluxos da familia.
            </p>
          </div>
          <Button asChild>
            <Link to="/pacientes/novo">Cadastrar primeira pessoa</Link>
          </Button>
        </section>
      )}
      <div className="divide-y divide-border border-y border-border">
        {query.data?.map((patient) => (
          <article
            className="grid gap-4 py-5 sm:grid-cols-[1fr_auto] sm:items-center"
            key={patient.id}
          >
            <div className="flex items-start gap-3">
              <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface">
                {patient.fotoUrl ? (
                  <img alt="" className="size-full object-cover" src={patient.fotoUrl} />
                ) : (
                  <UserRound aria-hidden="true" className="size-6 text-text-muted" />
                )}
              </div>
              <div>
                <h3 className="font-semibold">{patient.nomeCompleto}</h3>
                <p className="mt-1 text-sm text-text-muted">
                  {idade(patient.dataNascimento)} anos · {patient.cidade}/{patient.uf}
                </p>
                <p className="mt-2 line-clamp-2 text-sm">{patient.motivoCuidado}</p>
              </div>
            </div>
            <Button asChild variant="ghost">
              <Link to={`/pacientes/${patient.id}`}>
                Ver cadastro
                <ChevronRight aria-hidden="true" className="size-4" />
              </Link>
            </Button>
          </article>
        ))}
      </div>
    </div>
  );
}
