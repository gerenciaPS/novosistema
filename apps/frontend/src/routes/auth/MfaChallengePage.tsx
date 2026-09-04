import { MfaCodigoSchema, MfaRecoveryCodeSchema } from '@quero-cuidar/shared';
import { useMutation } from '@tanstack/react-query';
import { KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';

import { AuthPanel } from '@/components/auth/AuthPanel';
import { Button } from '@/components/ui/button';
import { getApiErrorMessage, logout, recoverMfa, verifyMfa } from '@/lib/auth-api';
import { useAuthStore } from '@/stores/auth-store';

type ChallengeMode = 'totp' | 'recovery';

interface ModeSelectorProps {
  mode: ChallengeMode;
  onChange: (mode: ChallengeMode) => void;
}

function ModeSelector({ mode, onChange }: ModeSelectorProps) {
  return (
    <div className="grid grid-cols-2 rounded-md border border-border bg-bg p-1" role="group">
      <button
        className={`min-h-11 rounded-sm px-3 text-sm font-medium ${mode === 'totp' ? 'bg-surface text-text' : 'text-text-muted'}`}
        type="button"
        onClick={() => onChange('totp')}
      >
        Aplicativo
      </button>
      <button
        className={`min-h-11 rounded-sm px-3 text-sm font-medium ${mode === 'recovery' ? 'bg-surface text-text' : 'text-text-muted'}`}
        type="button"
        onClick={() => onChange('recovery')}
      >
        Recuperacao
      </button>
    </div>
  );
}

interface CodeFieldProps {
  code: string;
  mode: ChallengeMode;
  onChange: (code: string) => void;
}

function CodeField({ code, mode, onChange }: CodeFieldProps) {
  const isTotp = mode === 'totp';
  const normalize = (value: string) =>
    isTotp
      ? value.replace(/\D/g, '').slice(0, 6)
      : value
          .toUpperCase()
          .replace(/[^A-Z2-9-]/g, '')
          .slice(0, 14);

  return (
    <label className="grid gap-2 text-sm font-medium" htmlFor="codigo-mfa">
      {isTotp ? 'Codigo de 6 digitos' : 'Codigo de recuperacao'}
      <input
        autoComplete={isTotp ? 'one-time-code' : 'off'}
        autoFocus
        className="min-h-12 rounded-md border border-border bg-bg px-3 text-center text-xl font-semibold outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-100"
        id="codigo-mfa"
        inputMode={isTotp ? 'numeric' : 'text'}
        maxLength={isTotp ? 6 : 14}
        pattern={isTotp ? '[0-9]{6}' : undefined}
        placeholder={isTotp ? '000000' : 'XXXX-XXXX-XXXX'}
        value={code}
        onChange={(event) => onChange(normalize(event.target.value))}
      />
    </label>
  );
}

function getChallengeError(
  validationError: string | undefined,
  mutation: { isError: boolean; error: Error | null },
  recoveryMutation: { isError: boolean; error: Error | null },
) {
  if (mutation.isError) {
    return getApiErrorMessage(mutation.error, 'Nao foi possivel confirmar o codigo.');
  }
  if (recoveryMutation.isError) {
    return getApiErrorMessage(recoveryMutation.error, 'Nao foi possivel recuperar o acesso.');
  }
  return validationError;
}

export function MfaChallengePage() {
  const [codigo, setCodigo] = useState('');
  const [mode, setMode] = useState<ChallengeMode>('totp');
  const [validationError, setValidationError] = useState<string>();
  const pending = useAuthStore((state) => state.mfaPending);
  const factorId = pending?.factorId;
  const usuario = useAuthStore((state) => state.usuario);
  const navigate = useNavigate();
  const location = useLocation();
  const destination = (location.state as { from?: string } | null)?.from ?? '/painel';

  const mutation = useMutation({
    mutationFn: verifyMfa,
    onSuccess: (result) =>
      navigate(result.usuario.perfilCompleto ? destination : '/perfil/completar', {
        replace: true,
      }),
  });

  const recoveryMutation = useMutation({
    mutationFn: recoverMfa,
    onSuccess: (result) =>
      navigate('/login', { replace: true, state: { notice: result.mensagem } }),
  });

  if (usuario) return <Navigate replace to="/painel" />;
  if (!factorId) return <Navigate replace to="/login" />;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setValidationError(undefined);
    if (!factorId) return;
    if (mode === 'recovery') {
      const result = MfaRecoveryCodeSchema.safeParse(codigo);
      if (!result.success) {
        setValidationError(
          result.error.issues[0]?.message ?? 'Revise o codigo de recuperacao informado.',
        );
        return;
      }
      recoveryMutation.mutate({ codigoRecuperacao: result.data });
      return;
    }

    const result = MfaCodigoSchema.safeParse(codigo);
    if (!result.success) {
      setValidationError(result.error.issues[0]?.message ?? 'Revise o codigo informado.');
      return;
    }
    mutation.mutate({ factorId, codigo: result.data });
  }

  async function handleCancel() {
    await logout();
    navigate('/login', { replace: true });
  }

  function handleModeChange(nextMode: ChallengeMode) {
    setMode(nextMode);
    setCodigo('');
    setValidationError(undefined);
  }

  const errorMessage = getChallengeError(validationError, mutation, recoveryMutation);
  const isPending = mutation.isPending || recoveryMutation.isPending;
  const isTotp = mode === 'totp';

  return (
    <AuthPanel
      title="Confirmar acesso"
      description="Digite o codigo atual do seu aplicativo autenticador."
      footer={
        <Button
          className="w-full"
          type="button"
          variant="ghost"
          onClick={() => void handleCancel()}
        >
          <LogOut aria-hidden="true" className="size-4" />
          Voltar ao login
        </Button>
      }
    >
      <form className="grid gap-4" onSubmit={handleSubmit}>
        <div className="flex size-11 items-center justify-center rounded-md bg-primary-50 text-primary">
          <ShieldCheck aria-hidden="true" className="size-6" />
        </div>

        <ModeSelector mode={mode} onChange={handleModeChange} />
        <CodeField code={codigo} mode={mode} onChange={setCodigo} />

        {errorMessage && (
          <p
            className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            role="alert"
          >
            {errorMessage}
          </p>
        )}

        <Button disabled={isPending} size="lg" type="submit">
          {isTotp ? (
            <ShieldCheck aria-hidden="true" className="size-4" />
          ) : (
            <KeyRound aria-hidden="true" className="size-4" />
          )}
          {isPending ? 'Confirmando...' : isTotp ? 'Confirmar codigo' : 'Recuperar acesso'}
        </Button>
      </form>
    </AuthPanel>
  );
}
