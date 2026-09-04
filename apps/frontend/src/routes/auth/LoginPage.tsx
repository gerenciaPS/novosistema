import { LoginBodySchema } from '@quero-cuidar/shared';
import { useMutation } from '@tanstack/react-query';
import { LogIn } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import { AuthPanel } from '@/components/auth/AuthPanel';
import { PasswordField } from '@/components/auth/PasswordField';
import { Button } from '@/components/ui/button';
import { getApiErrorMessage, login } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [validationError, setValidationError] = useState<string>();
  const usuario = useAuthStore((state) => state.usuario);
  const mfaPending = useAuthStore((state) => state.mfaPending);
  const navigate = useNavigate();
  const location = useLocation();
  const destination = (location.state as { from?: string } | null)?.from ?? '/painel';
  const notice = (location.state as { notice?: string } | null)?.notice;

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (result) => {
      const authenticatedDestination =
        !result.mfaRequired && !result.usuario.perfilCompleto ? '/perfil/completar' : destination;
      navigate(result.mfaRequired ? '/mfa' : authenticatedDestination, {
        replace: true,
        state: { from: destination },
      });
    },
  });

  if (usuario) return <Navigate replace to="/painel" />;
  if (mfaPending) return <Navigate replace state={{ from: destination }} to="/mfa" />;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setValidationError(undefined);
    const result = LoginBodySchema.safeParse({ email, senha });
    if (!result.success) {
      setValidationError(result.error.issues[0]?.message ?? 'Revise os dados informados.');
      return;
    }
    mutation.mutate(result.data);
  }

  const errorMessage = mutation.isError
    ? getApiErrorMessage(mutation.error, 'Nao foi possivel entrar.')
    : validationError;

  return (
    <AuthPanel
      title="Entrar"
      description="Use o email confirmado e sua senha para acessar sua conta."
      footer={
        <p className="text-center text-text-muted">
          Ainda nao tem conta?{' '}
          <Link
            className="inline-flex min-h-11 items-center font-medium text-primary hover:underline"
            to="/registro"
          >
            Criar conta
          </Link>
        </p>
      }
    >
      <form className="grid gap-4" onSubmit={handleSubmit}>
        {notice && (
          <p className="rounded-md border border-primary/30 bg-primary-50 p-3 text-sm text-primary">
            {notice}
          </p>
        )}
        <label className="grid gap-2 text-[13px] font-semibold" htmlFor="email">
          Email
          <input
            autoComplete="email"
            id="email"
            inputMode="email"
            className="min-h-10 rounded-md border border-border bg-bg-elevated px-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-100"
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <PasswordField
          autoComplete="current-password"
          id="senha"
          label="Senha"
          value={senha}
          onChange={(event) => setSenha(event.target.value)}
        />

        <div className="flex justify-end">
          <Link
            className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
            to="/esqueci-senha"
          >
            Esqueci minha senha
          </Link>
        </div>

        {errorMessage && (
          <p
            className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            role="alert"
          >
            {errorMessage}
          </p>
        )}

        <Button disabled={mutation.isPending} size="lg" type="submit">
          <LogIn aria-hidden="true" className="size-4" />
          {mutation.isPending ? 'Entrando...' : 'Entrar'}
        </Button>
      </form>
    </AuthPanel>
  );
}
