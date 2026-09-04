import type { CriarAcessoExternoBody } from '@quero-cuidar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, ShieldCheck, ShieldOff } from 'lucide-react';
import { useState } from 'react';
import { Navigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { listarPacientes } from '@/modules/pacientes/paciente-api';
import { useAuthStore } from '@/stores/auth-store';
import {
  criarAcessoExterno,
  listarAcessosExternos,
  revogarAcessoExterno,
} from './notificacoes-api';

type Permissao = CriarAcessoExternoBody['permissao'];
const expiraPadrao = () => new Date(Date.now() + 7 * 24 * 60 * 60_000).toISOString().slice(0, 16);

export function ExternalAccessManagementPage() {
  const usuario = useAuthStore((state) => state.usuario);
  const queryClient = useQueryClient();
  const [convite, setConvite] = useState<{ link: string; senhaTemporaria: string } | null>(null);
  const [form, setForm] = useState({
    pacienteId: '',
    nome: '',
    email: '',
    especialidade: '',
    permissao: 'leitura' as Permissao,
    expiraEm: expiraPadrao(),
  });
  const pacientes = useQuery({ queryKey: ['pacientes'], queryFn: listarPacientes });
  const acessos = useQuery({ queryKey: ['acessos-externos'], queryFn: listarAcessosExternos });
  const criar = useMutation({
    mutationFn: criarAcessoExterno,
    onSuccess: async (data) => {
      setConvite(data);
      await queryClient.invalidateQueries({ queryKey: ['acessos-externos'] });
    },
  });
  const revogar = useMutation({
    mutationFn: revogarAcessoExterno,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['acessos-externos'] }),
  });
  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo !== 'familia') return <Navigate replace to="/painel" />;
  const error = pacientes.error || acessos.error || criar.error || revogar.error;
  return (
    <div className="grid gap-6">
      <header className="border-b border-border pb-5">
        <p className="text-sm font-medium uppercase text-primary">Equipe multidisciplinar</p>
        <h2 className="mt-2 flex items-center gap-2 text-3xl font-semibold">
          <ShieldCheck className="size-7" />
          Acessos temporarios
        </h2>
        <p className="mt-2 text-text-muted">
          Compartilhe apenas pelo prazo e nivel de permissao necessarios.
        </p>
      </header>
      {convite && (
        <section className="grid gap-2 rounded-lg border border-success/40 bg-success/10 p-4">
          <h3 className="font-semibold">Credenciais criadas — copie agora</h3>
          <p className="break-all text-sm">
            <strong>Link:</strong> {convite.link}
          </p>
          <p>
            <strong>Senha temporaria:</strong> {convite.senhaTemporaria}
          </p>
          <Button
            className="w-fit"
            variant="outline"
            onClick={() =>
              void navigator.clipboard.writeText(
                `${convite.link}\nSenha: ${convite.senhaTemporaria}`,
              )
            }
          >
            <Copy className="size-4" />
            Copiar convite
          </Button>
        </section>
      )}
      <form
        className="grid gap-3 rounded-lg border border-border p-4 md:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          criar.mutate({ ...form, expiraEm: new Date(form.expiraEm).toISOString() });
        }}
      >
        <label className="grid gap-1 text-sm font-medium">
          Cliente assistido
          <select
            required
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            value={form.pacienteId}
            onChange={(event) => setForm({ ...form, pacienteId: event.target.value })}
          >
            <option value="">Selecione</option>
            {pacientes.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nomeCompleto}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Nome do profissional
          <input
            required
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            value={form.nome}
            onChange={(event) => setForm({ ...form, nome: event.target.value })}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Email
          <input
            required
            type="email"
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Especialidade
          <input
            required
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            value={form.especialidade}
            onChange={(event) => setForm({ ...form, especialidade: event.target.value })}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Permissao
          <select
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            value={form.permissao}
            onChange={(event) => setForm({ ...form, permissao: event.target.value as Permissao })}
          >
            <option value="leitura">Somente leitura</option>
            <option value="leitura_orientacoes">Leitura + orientacoes</option>
            <option value="leitura_edicao">Leitura + edicao limitada</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Expira em
          <input
            required
            type="datetime-local"
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            value={form.expiraEm}
            onChange={(event) => setForm({ ...form, expiraEm: event.target.value })}
          />
        </label>
        <Button className="md:col-span-2" disabled={criar.isPending} type="submit">
          Criar convite temporario
        </Button>
      </form>
      <section className="grid gap-3">
        {acessos.data?.map((acesso) => (
          <article
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4"
            key={acesso.id}
          >
            <div>
              <h3 className="font-semibold">
                {acesso.nome} · {acesso.especialidade}
              </h3>
              <p className="text-sm text-text-muted">
                {acesso.permissao} · expira {new Date(acesso.expiraEm).toLocaleString('pt-BR')}
                {acesso.revogadoEm ? ' · revogado' : ''}
              </p>
            </div>
            {!acesso.revogadoEm && (
              <Button
                variant="danger"
                disabled={revogar.isPending}
                onClick={() => revogar.mutate(acesso.id)}
              >
                <ShieldOff className="size-4" />
                Revogar
              </Button>
            )}
          </article>
        ))}
      </section>
      {error && (
        <p className="text-sm text-danger" role="alert">
          {getApiErrorMessage(error, 'Nao foi possivel gerenciar os acessos.')}
        </p>
      )}
    </div>
  );
}
