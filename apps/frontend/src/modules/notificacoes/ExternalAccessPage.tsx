import type { SessaoAcessoExterno } from '@quero-cuidar/shared';
import { useMutation } from '@tanstack/react-query';
import { HeartPulse, Send } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { abrirAcessoExterno, registrarOrientacaoExterna } from './notificacoes-api';

export function ExternalAccessPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [senha, setSenha] = useState('');
  const [sessao, setSessao] = useState<SessaoAcessoExterno | null>(null);
  const [orientacao, setOrientacao] = useState('');
  const [prontuarioId, setProntuarioId] = useState('');
  const abrir = useMutation({
    mutationFn: () => abrirAcessoExterno({ token, senha }),
    onSuccess: (data) => {
      setSessao(data);
      setProntuarioId(data.prontuarios[0]?.id ?? '');
    },
  });
  const orientar = useMutation({
    mutationFn: () => registrarOrientacaoExterna({ token, senha, prontuarioId, orientacao }),
    onSuccess: () => setOrientacao(''),
  });
  const podeOrientar = sessao?.permissao !== 'leitura';
  return (
    <main className="min-h-dvh bg-bg px-4 py-8 text-text">
      <div className="mx-auto grid max-w-3xl gap-6">
        <header className="flex items-center gap-3 border-b border-border pb-5">
          <span className="flex size-12 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <HeartPulse className="size-7" />
          </span>
          <div>
            <p className="text-sm text-text-muted">Quero Cuidar</p>
            <h1 className="text-2xl font-semibold">Acesso profissional temporario</h1>
          </div>
        </header>
        {!sessao && (
          <form
            className="grid gap-4 rounded-lg border border-border p-5"
            onSubmit={(event) => {
              event.preventDefault();
              abrir.mutate();
            }}
          >
            <p className="text-sm text-text-muted">
              Use a senha temporaria enviada separadamente pela familia. O acesso e auditado e
              expira automaticamente.
            </p>
            <label className="grid gap-1 font-medium">
              Senha temporaria
              <input
                required
                minLength={8}
                type="password"
                className="min-h-11 rounded-md border border-border bg-bg px-3"
                value={senha}
                onChange={(event) => setSenha(event.target.value)}
              />
            </label>
            <Button disabled={!token || abrir.isPending} type="submit">
              Abrir prontuario
            </Button>
          </form>
        )}
        {sessao && (
          <>
            <section className="rounded-lg border border-border p-5">
              <p className="text-sm uppercase text-primary">{sessao.especialidade}</p>
              <h2 className="mt-1 text-2xl font-semibold">{sessao.paciente.nomeCompleto}</h2>
              <p className="mt-2 text-sm text-text-muted">
                Permissao: {sessao.permissao} · expira{' '}
                {new Date(sessao.expiraEm).toLocaleString('pt-BR')}
              </p>
            </section>
            <section className="grid gap-3">
              {sessao.prontuarios.map((prontuario) => (
                <article className="rounded-lg border border-border p-4" key={prontuario.id}>
                  <h3 className="font-semibold">
                    Prontuario {prontuario.tipo} · {prontuario.status}
                  </h3>
                  <p className="mt-2 whitespace-pre-wrap">
                    {prontuario.descricaoCuidado || 'Sem descricao registrada.'}
                  </p>
                  {prontuario.intercorrencias && (
                    <p className="mt-2 text-sm">
                      <strong>Intercorrencias:</strong> {prontuario.intercorrencias}
                    </p>
                  )}
                </article>
              ))}
            </section>
            {podeOrientar && sessao.prontuarios.length > 0 && (
              <form
                className="grid gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  orientar.mutate();
                }}
              >
                <h3 className="font-semibold">Registrar orientacao</h3>
                <label className="grid gap-1 text-sm font-medium">
                  Prontuario
                  <select
                    className="min-h-11 rounded-md border border-border bg-bg px-3"
                    value={prontuarioId}
                    onChange={(event) => setProntuarioId(event.target.value)}
                  >
                    {sessao.prontuarios.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.tipo} · {new Date(p.atualizadoEm).toLocaleDateString('pt-BR')}
                      </option>
                    ))}
                  </select>
                </label>
                <textarea
                  required
                  minLength={3}
                  maxLength={5000}
                  className="min-h-28 rounded-md border border-border bg-bg p-3"
                  value={orientacao}
                  onChange={(event) => setOrientacao(event.target.value)}
                />
                <Button disabled={orientar.isPending} type="submit">
                  <Send className="size-4" />
                  Enviar orientacao
                </Button>
                {orientar.isSuccess && (
                  <p className="text-sm text-success">Orientacao registrada com auditoria.</p>
                )}
              </form>
            )}
          </>
        )}
        {(abrir.error || orientar.error) && (
          <p
            className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            role="alert"
          >
            {getApiErrorMessage(
              abrir.error || orientar.error,
              'Nao foi possivel acessar o prontuario.',
            )}
          </p>
        )}
      </div>
    </main>
  );
}
