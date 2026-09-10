import { EmailBodySchema } from '@quero-cuidar/shared';
import { useMutation, useQuery, type UseMutationResult } from '@tanstack/react-query';
import { CheckCircle2, MailCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { AuthPanel } from '@/components/auth/AuthPanel';
import { Button } from '@/components/ui/button';
import { getApiErrorMessage, resendVerification, verifyEmail } from '@/lib/auth-api';
import { parseAuthCallbackFragment, type AuthCallbackFragment } from './auth-callback-fragment';

interface ResendFormProps {
  email: string;
  setEmail: (email: string) => void;
  resend: UseMutationResult<{ mensagem: string }, Error, string>;
}

function getConfirmedMessage(message: string | undefined, fragment: AuthCallbackFragment) {
  if (message) return message;
  if (fragment.hasSession && !fragment.hasError) {
    return 'Sua conta foi confirmada. Entre para continuar.';
  }
  return undefined;
}

function FragmentError({ hasError }: { hasError: boolean }) {
  if (!hasError) return null;
  return (
    <p
      className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
      role="alert"
    >
      O link e invalido ou expirou. Solicite uma nova confirmacao.
    </p>
  );
}

function ResendForm({ email, setEmail, resend }: ResendFormProps) {
  const [validationError, setValidationError] = useState<string>();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = EmailBodySchema.safeParse({ email });
    if (!result.success) {
      setValidationError(result.error.issues[0]?.message);
      return;
    }
    setValidationError(undefined);
    resend.mutate(result.data.email);
  }

  return (
    <form className="grid gap-3" onSubmit={handleSubmit}>
      <label className="grid gap-2 text-sm font-medium" htmlFor="email">
        Email da conta
        <input
          id="email"
          className="min-h-11 rounded-md border border-border bg-bg px-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-100"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      {(validationError || resend.isError) && (
        <p className="text-sm text-danger" role="alert">
          {validationError ?? getApiErrorMessage(resend.error, 'Nao foi possivel reenviar.')}
        </p>
      )}
      {resend.isSuccess && <p className="text-sm text-success">{resend.data.mensagem}</p>}
      <Button disabled={resend.isPending} type="submit" variant="outline">
        {resend.isPending ? 'Reenviando...' : 'Reenviar confirmacao'}
      </Button>
    </form>
  );
}

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const tokenHash = searchParams.get('token_hash');
  const [initialFragment] = useState(() => parseAuthCallbackFragment(location.hash));
  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const initialMessage = (location.state as { message?: string } | null)?.message;

  useEffect(() => {
    if (!location.hash) return;
    navigate({ pathname: location.pathname, search: location.search }, { replace: true });
  }, [location.hash, location.pathname, location.search, navigate]);

  const verification = useQuery({
    queryKey: ['verify-email', tokenHash],
    queryFn: () => verifyEmail(tokenHash!),
    enabled: Boolean(tokenHash),
    retry: false,
  });
  const resend = useMutation({ mutationFn: resendVerification });
  const confirmedMessage = getConfirmedMessage(verification.data?.mensagem, initialFragment);

  if (confirmedMessage) {
    return (
      <AuthPanel title="Email confirmado" description={confirmedMessage}>
        <div className="grid gap-5 text-center">
          <CheckCircle2 aria-hidden="true" className="mx-auto size-12 text-success" />
          <Button asChild size="lg">
            <Link to="/login">Entrar na conta</Link>
          </Button>
        </div>
      </AuthPanel>
    );
  }

  return (
    <AuthPanel
      title={verification.isLoading ? 'Confirmando email' : 'Verifique seu email'}
      description={
        verification.isLoading
          ? 'Estamos validando seu link de confirmacao.'
          : (initialMessage ?? 'Enviamos um link para ativar sua conta.')
      }
      footer={
        <Link className="block text-center font-medium text-primary hover:underline" to="/login">
          Voltar para o login
        </Link>
      }
    >
      <div className="grid gap-5">
        <MailCheck aria-hidden="true" className="mx-auto size-11 text-primary" />

        {verification.isError && (
          <p
            className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            role="alert"
          >
            {getApiErrorMessage(verification.error, 'O link e invalido ou expirou.')}
          </p>
        )}

        <FragmentError hasError={initialFragment.hasError} />

        {!verification.isLoading && !verification.isSuccess && (
          <ResendForm email={email} resend={resend} setEmail={setEmail} />
        )}
      </div>
    </AuthPanel>
  );
}
