import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MailPlus, UsersRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';
import {
  atualizarPagadorEmpresa,
  convidarGestor,
  criarVinculoGestor,
  listarCasasGestaoMensal,
  listarPagadoresEscala,
  listarVinculosGestor,
  vincularGestorPaciente,
} from './gestao-escala-api';

const queryKey = ['vinculos-gestor-escala'];

// eslint-disable-next-line complexity
export function AdminGestoresPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const queryClient = useQueryClient();
  const [convite, setConvite] = useState<{
    nomeCompleto: string;
    email: string;
    cargo: 'gestor_escala' | 'supervisora_enfermagem';
  }>({
    nomeCompleto: '',
    email: '',
    cargo: 'supervisora_enfermagem',
  });
  const [vinculo, setVinculo] = useState({ gestorEmail: '', familiaEmail: '' });
  const [vinculoCasa, setVinculoCasa] = useState({ gestorEmail: '', pacienteId: '' });
  const [empresa, setEmpresa] = useState({ nome: 'Presença Saúde', cnpj: '' });
  const vinculos = useQuery({ queryKey, queryFn: listarVinculosGestor });
  const pagadores = useQuery({ queryKey: ['pagadores-escala'], queryFn: listarPagadoresEscala });
  const casas = useQuery({ queryKey: ['casas-gestao-mensal'], queryFn: listarCasasGestaoMensal });
  const convidar = useMutation({
    mutationFn: convidarGestor,
    onSuccess: () => setConvite({ nomeCompleto: '', email: '', cargo: 'supervisora_enfermagem' }),
  });
  const vincular = useMutation({
    mutationFn: criarVinculoGestor,
    onSuccess: () => {
      setVinculo({ gestorEmail: '', familiaEmail: '' });
      void queryClient.invalidateQueries({ queryKey });
    },
  });
  const salvarEmpresa = useMutation({
    mutationFn: atualizarPagadorEmpresa,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['pagadores-escala'] }),
  });
  const vincularCasa = useMutation({
    mutationFn: vincularGestorPaciente,
    onSuccess: () => setVinculoCasa({ gestorEmail: '', pacienteId: '' }),
  });
  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo !== 'admin') return <Navigate replace to="/painel" />;

  const error =
    convidar.error ?? vincular.error ?? vincularCasa.error ?? salvarEmpresa.error ?? vinculos.error;
  function submitConvite(event: FormEvent) {
    event.preventDefault();
    convidar.mutate(convite);
  }
  function submitVinculo(event: FormEvent) {
    event.preventDefault();
    vincular.mutate(vinculo);
  }
  function submitEmpresa(event: FormEvent) {
    event.preventDefault();
    salvarEmpresa.mutate(empresa);
  }
  function submitVinculoCasa(event: FormEvent) {
    event.preventDefault();
    vincularCasa.mutate(vinculoCasa);
  }

  return (
    <div className="grid gap-6">
      <header className="border-b border-border pb-5">
        <p className="text-sm font-medium uppercase text-primary">Administração</p>
        <h2 className="mt-2 text-3xl font-semibold">Gestores de escala</h2>
        <p className="mt-2 text-text-muted">
          Crie contas somente por convite e estabeleça vínculos administrativos.
        </p>
      </header>
      <div className="grid gap-4 lg:grid-cols-2">
        <form
          className="grid gap-3 rounded-lg border border-border bg-bg-elevated p-4"
          onSubmit={submitConvite}
        >
          <h3 className="flex items-center gap-2 font-semibold">
            <MailPlus className="size-5 text-primary" />
            Convidar gestor
          </h3>
          <label className="grid gap-2 text-sm font-medium">
            Nome completo
            <input
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              required
              value={convite.nomeCompleto}
              onChange={(event) => setConvite({ ...convite, nomeCompleto: event.target.value })}
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Email
            <input
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              required
              type="email"
              value={convite.email}
              onChange={(event) => setConvite({ ...convite, email: event.target.value })}
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Função
            <select
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              value={convite.cargo}
              onChange={(event) =>
                setConvite({
                  ...convite,
                  cargo: event.target.value as 'gestor_escala' | 'supervisora_enfermagem',
                })
              }
            >
              <option value="supervisora_enfermagem">Enfermeira supervisora</option>
              <option value="gestor_escala">Gestor de escala</option>
            </select>
          </label>
          <Button disabled={convidar.isPending} type="submit">
            Enviar convite
          </Button>
          {convidar.isSuccess && <p className="text-sm text-success">{convidar.data.mensagem}</p>}
        </form>
        <form
          className="grid gap-3 rounded-lg border border-border bg-bg-elevated p-4"
          onSubmit={submitVinculo}
        >
          <h3 className="flex items-center gap-2 font-semibold">
            <UsersRound className="size-5 text-primary" />
            Vincular família
          </h3>
          <label className="grid gap-2 text-sm font-medium">
            Email do gestor
            <input
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              required
              type="email"
              value={vinculo.gestorEmail}
              onChange={(event) => setVinculo({ ...vinculo, gestorEmail: event.target.value })}
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Email da família
            <input
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              required
              type="email"
              value={vinculo.familiaEmail}
              onChange={(event) => setVinculo({ ...vinculo, familiaEmail: event.target.value })}
            />
          </label>
          <Button disabled={vincular.isPending} type="submit">
            Criar vínculo
          </Button>
        </form>
      </div>
      <form
        className="grid gap-3 rounded-lg border border-border bg-bg-elevated p-4 md:grid-cols-[1fr_1fr_auto] md:items-end"
        onSubmit={submitVinculoCasa}
      >
        <label className="grid gap-2 text-sm font-medium">
          Email do gestor ou supervisor
          <input
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            required
            type="email"
            value={vinculoCasa.gestorEmail}
            onChange={(event) =>
              setVinculoCasa({ ...vinculoCasa, gestorEmail: event.target.value })
            }
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Casa atendida
          <select
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            required
            value={vinculoCasa.pacienteId}
            onChange={(event) => setVinculoCasa({ ...vinculoCasa, pacienteId: event.target.value })}
          >
            <option value="">Selecione</option>
            {casas.data?.map((casa) => (
              <option key={casa.pacienteId} value={casa.pacienteId}>
                {casa.pacienteNome}
              </option>
            ))}
          </select>
        </label>
        <Button disabled={vincularCasa.isPending} type="submit">
          Vincular à casa
        </Button>
        {vincularCasa.isSuccess && (
          <p className="text-xs text-success md:col-span-3">
            Acesso à casa liberado para o gestor/supervisor.
          </p>
        )}
      </form>
      <form
        className="grid gap-3 rounded-lg border border-border bg-bg-elevated p-4 md:grid-cols-[1fr_1fr_auto] md:items-end"
        onSubmit={submitEmpresa}
      >
        <label className="grid gap-2 text-sm font-medium">
          Nome empresarial
          <input
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            required
            value={empresa.nome}
            onChange={(event) => setEmpresa({ ...empresa, nome: event.target.value })}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          CNPJ da empresa
          <input
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            inputMode="numeric"
            placeholder="Cadastre quando estiver disponível"
            required
            value={empresa.cnpj}
            onChange={(event) => setEmpresa({ ...empresa, cnpj: event.target.value })}
          />
        </label>
        <Button disabled={salvarEmpresa.isPending} type="submit">
          Ativar pagador
        </Button>
        <p className="text-xs text-text-muted md:col-span-3">
          Situação atual:{' '}
          {pagadores.data?.find((item) => item.tipo === 'empresa')?.status ?? 'carregando'}. A
          empresa permanece indisponível nas escalas enquanto o CNPJ não for cadastrado.
        </p>
      </form>
      {error && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {getApiErrorMessage(error, 'Não foi possível concluir a operação.')}
        </p>
      )}
      <section className="grid gap-2">
        <h3 className="font-semibold">Vínculos cadastrados</h3>
        {vinculos.data?.map((item) => (
          <div className="rounded-md border border-border p-3 text-sm" key={item.id}>
            <strong>{item.gestorNome}</strong> → {item.familiaNome} · {item.status}
          </div>
        ))}
      </section>
    </div>
  );
}
