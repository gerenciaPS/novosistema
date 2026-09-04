import { EmailBodySchema } from '@quero-cuidar/shared';
import { useMutation } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';

import { AuthPanel } from '@/components/auth/AuthPanel';
import { Button } from '@/components/ui/button';
import { getApiErrorMessage, requestPasswordReset } from '@/lib/auth-api';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [validationError, setValidationError] = useState<string>();
  const mutation = useMutation({ mutationFn: requestPasswordReset });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = EmailBodySchema.safeParse({ email });
    if (!result.success) {
      setValidationError(result.error.issues[0]?.message);
      return;
    }
    setValidationError(undefined);
    mutation.mutate(result.data.email);
  }

  return (
    <AuthPanel
      title="Recuperar senha"
      description="Informe seu email para receber um link de redefinicao."
      footer={
        <Link className="block text-center font-medium text-primary hover:underline" to="/login">
          Voltar para o login
        </Link>
      }
    >
      <form className="grid gap-4" onSubmit={handleSubmit}>
        <label className="grid gap-2 text-sm font-medium" htmlFor="email">
          Email
          <input
            autoComplete="email"
            id="email"
            className="min-h-11 rounded-md border border-border bg-bg px-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-100"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>

        {(validationError || mutation.isError) && (
          <p
            className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            role="alert"
          >
            {validationError ??
              getApiErrorMessage(mutation.error, 'Nao foi possivel enviar o email.')}
          </p>
        )}
        {mutation.isSuccess && (
          <p
            className="rounded-md border border-success/30 bg-success/10 p-3 text-sm text-text"
            role="status"
          >
            {mutation.data.mensagem}
          </p>
        )}

        <Button disabled={mutation.isPending} size="lg" type="submit">
          <Mail aria-hidden="true" className="size-4" />
          {mutation.isPending ? 'Enviando...' : 'Enviar link'}
        </Button>
      </form>
    </AuthPanel>
  );
}
