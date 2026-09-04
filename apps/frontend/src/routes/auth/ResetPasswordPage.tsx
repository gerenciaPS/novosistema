import { RedefinirSenhaBodySchema } from '@quero-cuidar/shared';
import { useMutation } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { AuthPanel } from '@/components/auth/AuthPanel';
import { PasswordField } from '@/components/auth/PasswordField';
import { Button } from '@/components/ui/button';
import { getApiErrorMessage, resetPassword } from '@/lib/auth-api';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [validationError, setValidationError] = useState<string>();
  const tokenHash = searchParams.get('token_hash') ?? '';
  const mutation = useMutation({ mutationFn: resetPassword });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (senha !== confirmacao) {
      setValidationError('As senhas nao coincidem.');
      return;
    }
    const result = RedefinirSenhaBodySchema.safeParse({ tokenHash, senha });
    if (!result.success) {
      setValidationError(result.error.issues[0]?.message ?? 'O link e invalido.');
      return;
    }
    setValidationError(undefined);
    mutation.mutate(result.data);
  }

  if (mutation.isSuccess) {
    return (
      <AuthPanel title="Senha atualizada" description={mutation.data.mensagem}>
        <Button asChild className="w-full" size="lg">
          <Link to="/login">Entrar com a nova senha</Link>
        </Button>
      </AuthPanel>
    );
  }

  return (
    <AuthPanel
      title="Nova senha"
      description="Escolha uma senha forte que ainda nao tenha usado nesta conta."
    >
      <form className="grid gap-4" onSubmit={handleSubmit}>
        <PasswordField
          id="senha"
          label="Nova senha"
          value={senha}
          onChange={(event) => setSenha(event.target.value)}
        />
        <PasswordField
          id="confirmacao"
          label="Confirmar nova senha"
          value={confirmacao}
          onChange={(event) => setConfirmacao(event.target.value)}
        />

        {(validationError || mutation.isError) && (
          <p
            className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            role="alert"
          >
            {validationError ??
              getApiErrorMessage(mutation.error, 'Nao foi possivel redefinir a senha.')}
          </p>
        )}

        <Button disabled={mutation.isPending || !tokenHash} size="lg" type="submit">
          <KeyRound aria-hidden="true" className="size-4" />
          {mutation.isPending ? 'Atualizando...' : 'Atualizar senha'}
        </Button>
      </form>
    </AuthPanel>
  );
}
