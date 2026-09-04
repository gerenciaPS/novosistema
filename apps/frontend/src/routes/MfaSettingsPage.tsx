import { MfaCodigoSchema, type MfaSetup } from '@quero-cuidar/shared';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import {
  disableMfa,
  generateMfaRecoveryCodes,
  getApiErrorMessage,
  startMfa,
  verifyMfa,
} from '@/lib/auth-api';
import { SettingsContent } from '@/routes/MfaSettingsSections';
import { useAuthStore } from '@/stores/auth-store';

function getOperationError(
  errors: Array<[boolean, Error | null, string]>,
  validationError: string | undefined,
) {
  const operation = errors.find(([isError]) => isError);
  if (!operation) return validationError;
  return getApiErrorMessage(operation[1], operation[2]);
}

export function MfaSettingsPage() {
  const [setup, setSetup] = useState<MfaSetup>();
  const [codigo, setCodigo] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>();
  const [validationError, setValidationError] = useState<string>();
  const usuario = useAuthStore((state) => state.usuario);
  const navigate = useNavigate();

  const startMutation = useMutation({ mutationFn: startMfa, onSuccess: setSetup });
  const verifyMutation = useMutation({
    mutationFn: async (input: Parameters<typeof verifyMfa>[0]) => {
      await verifyMfa(input);
      return generateMfaRecoveryCodes();
    },
    onSuccess: (result) => setRecoveryCodes(result.codigos),
  });
  const recoveryCodesMutation = useMutation({
    mutationFn: generateMfaRecoveryCodes,
    onSuccess: (result) => setRecoveryCodes(result.codigos),
  });
  const disableMutation = useMutation({
    mutationFn: disableMfa,
    onSuccess: () => navigate('/login', { replace: true }),
  });

  function handleVerify(event: FormEvent) {
    event.preventDefault();
    setValidationError(undefined);
    const result = MfaCodigoSchema.safeParse(codigo);
    if (!result.success || !setup) {
      setValidationError(result.error?.issues[0]?.message ?? 'Inicie a configuracao novamente.');
      return;
    }
    verifyMutation.mutate({ factorId: setup.factorId, codigo: result.data });
  }

  async function copySecret() {
    if (!setup) return;
    await navigator.clipboard.writeText(setup.segredo);
    setCopiado(true);
  }

  async function copyRecoveryCodes() {
    if (!recoveryCodes) return;
    await navigator.clipboard.writeText(recoveryCodes.join('\n'));
    setCopiado(true);
  }

  const operationError = getOperationError(
    [
      [startMutation.isError, startMutation.error, 'Nao foi possivel iniciar o MFA.'],
      [verifyMutation.isError, verifyMutation.error, 'Nao foi possivel ativar o MFA.'],
      [disableMutation.isError, disableMutation.error, 'Nao foi possivel desativar o MFA.'],
      [
        recoveryCodesMutation.isError,
        recoveryCodesMutation.error,
        'Nao foi possivel gerar novos codigos de recuperacao.',
      ],
    ],
    validationError,
  );

  return (
    <div className="grid max-w-3xl gap-6">
      <header className="grid gap-3">
        <Button asChild className="w-fit" size="sm" variant="ghost">
          <Link to="/painel">
            <ArrowLeft aria-hidden="true" className="size-4" />
            Voltar
          </Link>
        </Button>
        <div>
          <p className="text-sm font-medium uppercase text-primary">Seguranca</p>
          <h2 className="mt-2 text-3xl font-semibold leading-tight">Autenticacao em duas etapas</h2>
        </div>
      </header>

      <SettingsContent
        code={codigo}
        copied={copiado}
        disabling={disableMutation.isPending}
        generating={recoveryCodesMutation.isPending}
        mfaActive={Boolean(usuario?.mfaAtivo)}
        recoveryCodes={recoveryCodes}
        setup={setup}
        starting={startMutation.isPending}
        verifying={verifyMutation.isPending}
        onCodeChange={setCodigo}
        onComplete={() => navigate('/painel', { replace: true })}
        onCopyRecoveryCodes={() => void copyRecoveryCodes()}
        onCopySecret={() => void copySecret()}
        onDisable={() => disableMutation.mutate()}
        onGenerate={() => recoveryCodesMutation.mutate()}
        onStart={() => startMutation.mutate()}
        onVerify={handleVerify}
      />

      {operationError && (
        <p
          className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          role="alert"
        >
          {operationError}
        </p>
      )}
    </div>
  );
}
