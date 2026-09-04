import { RegistrarBodySchema, type TipoCadastroSchema } from '@quero-cuidar/shared';
import { useMutation } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { z } from 'zod';

import { AuthPanel } from '@/components/auth/AuthPanel';
import { PasswordField } from '@/components/auth/PasswordField';
import { Button } from '@/components/ui/button';
import { getApiErrorMessage, register } from '@/lib/auth-api';

type TipoCadastro = z.infer<typeof TipoCadastroSchema>;

const careTypes: Array<{ value: TipoCadastro; label: string }> = [
  { value: 'cuidador', label: 'Cuidador(a)' },
  { value: 'tecnico', label: 'Tecnico(a) de enfermagem' },
  { value: 'enfermeiro', label: 'Enfermeiro(a)' },
];

export function RegisterPage() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [tipo, setTipo] = useState<TipoCadastro>('familia');
  const [aceiteTermos, setAceiteTermos] = useState(false);
  const [validationError, setValidationError] = useState<string>();
  const navigate = useNavigate();

  const mutation = useMutation({
    mutationFn: register,
    onSuccess: (result) =>
      navigate(`/verificar-email?email=${encodeURIComponent(email)}`, {
        state: { message: result.mensagem },
      }),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setValidationError(undefined);
    const result = RegistrarBodySchema.safeParse({ email, senha, tipo, aceiteTermos });
    if (!result.success) {
      setValidationError(result.error.issues[0]?.message ?? 'Revise os dados informados.');
      return;
    }
    mutation.mutate(result.data);
  }

  const errorMessage = mutation.isError
    ? getApiErrorMessage(mutation.error, 'Nao foi possivel criar a conta.')
    : validationError;

  return (
    <AuthPanel
      title="Criar conta"
      description="Escolha como voce participara da plataforma. O perfil completo vem na proxima etapa."
      footer={
        <p className="text-center text-text-muted">
          Ja tem conta?{' '}
          <Link
            className="inline-flex min-h-11 items-center font-medium text-primary hover:underline"
            to="/login"
          >
            Entrar
          </Link>
        </p>
      }
    >
      <form className="grid gap-4" onSubmit={handleSubmit}>
        <fieldset className="grid gap-4">
          <legend className="text-sm font-semibold">Como voce participara da plataforma?</legend>
          <label className="flex min-h-14 cursor-pointer items-start gap-3 rounded-md border border-border p-3">
            <input
              checked={tipo === 'familia'}
              className="mt-1 size-4 accent-primary"
              name="tipo"
              type="radio"
              value="familia"
              onChange={() => setTipo('familia')}
            />
            <span>
              <strong className="block text-sm">Familia ou responsavel</strong>
              <span className="text-xs leading-5 text-text-muted">
                Busca e contrata profissionais.
              </span>
            </span>
          </label>

          <div className="grid gap-2 border-t border-border pt-4">
            <div>
              <p className="text-sm font-semibold">Profissional do cuidado</p>
              <p className="text-xs leading-5 text-text-muted">
                Participa de escalas e plantoes regulares.
              </p>
            </div>
            {careTypes.map((option) => (
              <label
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-border px-3"
                key={option.value}
              >
                <input
                  checked={tipo === option.value}
                  className="size-4 accent-primary"
                  name="tipo"
                  type="radio"
                  value={option.value}
                  onChange={() => setTipo(option.value)}
                />
                <span className="text-sm font-medium">{option.label}</span>
              </label>
            ))}
          </div>

          <label className="flex min-h-16 cursor-pointer items-start gap-3 border-t border-border pt-4">
            <input
              checked={tipo === 'assistente'}
              className="mt-1 size-4 accent-primary"
              name="tipo"
              type="radio"
              value="assistente"
              onChange={() => setTipo('assistente')}
            />
            <span>
              <strong className="block text-sm">
                Profissional assistente / equipe multidisciplinar
              </strong>
              <span className="text-xs leading-5 text-text-muted">
                Acompanha o cliente, mas nao participa da escala regular de plantoes.
              </span>
            </span>
          </label>
        </fieldset>

        <label className="grid gap-2 text-sm font-medium" htmlFor="email">
          Email
          <input
            autoComplete="email"
            id="email"
            inputMode="email"
            className="min-h-11 rounded-md border border-border bg-bg px-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-100"
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>

        <PasswordField
          autoComplete="new-password"
          id="senha"
          label="Senha"
          value={senha}
          onChange={(event) => setSenha(event.target.value)}
        />
        <p className="text-xs leading-5 text-text-muted">
          Use 8 ou mais caracteres com maiuscula, minuscula, numero e caractere especial.
        </p>

        <label className="flex items-start gap-3 text-sm leading-6" htmlFor="aceite-termos">
          <input
            checked={aceiteTermos}
            className="mt-1 size-4 accent-primary"
            id="aceite-termos"
            type="checkbox"
            onChange={(event) => setAceiteTermos(event.target.checked)}
          />
          <span>Li e aceito os termos de uso e a politica de privacidade.</span>
        </label>

        {errorMessage && (
          <p
            className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            role="alert"
          >
            {errorMessage}
          </p>
        )}

        <Button disabled={mutation.isPending} size="lg" type="submit">
          <UserPlus aria-hidden="true" className="size-4" />
          {mutation.isPending ? 'Criando conta...' : 'Criar conta'}
        </Button>
      </form>
    </AuthPanel>
  );
}
