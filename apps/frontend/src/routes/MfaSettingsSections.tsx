import type { MfaSetup } from '@quero-cuidar/shared';
import { Check, Clipboard, KeyRound, RefreshCw, ShieldCheck, ShieldOff } from 'lucide-react';
import type { FormEvent } from 'react';

import { Button } from '@/components/ui/button';

interface RecoveryCodesSectionProps {
  codes: string[];
  copied: boolean;
  onCopy: () => void;
  onComplete: () => void;
}

function RecoveryCodesSection({ codes, copied, onCopy, onComplete }: RecoveryCodesSectionProps) {
  return (
    <section className="grid gap-5 rounded-lg border border-border bg-bg-elevated p-5">
      <div className="flex items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary-50 text-primary">
          <KeyRound aria-hidden="true" className="size-6" />
        </div>
        <div>
          <h3 className="font-semibold">Salve seus codigos de recuperacao</h3>
          <p className="mt-1 text-sm leading-6 text-text-muted">
            Eles aparecem somente agora. Cada codigo recupera a conta uma vez caso voce perca o
            autenticador.
          </p>
        </div>
      </div>

      <ol className="grid border-y border-border sm:grid-cols-2 sm:divide-x sm:divide-x-reverse sm:divide-border">
        {codes.map((recoveryCode) => (
          <li
            className="border-b border-border px-3 py-2 font-mono text-sm last:border-b-0"
            key={recoveryCode}
          >
            {recoveryCode}
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="button" variant="outline" onClick={onCopy}>
          {copied ? (
            <Check aria-hidden="true" className="size-4" />
          ) : (
            <Clipboard aria-hidden="true" className="size-4" />
          )}
          {copied ? 'Codigos copiados' : 'Copiar codigos'}
        </Button>
        <Button type="button" onClick={onComplete}>
          Concluir
        </Button>
      </div>
    </section>
  );
}

interface ActiveMfaSectionProps {
  disabling: boolean;
  generating: boolean;
  onDisable: () => void;
  onGenerate: () => void;
}

function ActiveMfaSection({ disabling, generating, onDisable, onGenerate }: ActiveMfaSectionProps) {
  return (
    <section className="grid gap-5 rounded-lg border border-border bg-bg-elevated p-5">
      <div className="flex items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary-50 text-primary">
          <ShieldCheck aria-hidden="true" className="size-6" />
        </div>
        <div>
          <h3 className="font-semibold">MFA ativo</h3>
          <p className="mt-1 text-sm leading-6 text-text-muted">
            Sua conta exige o codigo do autenticador apos a senha.
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row">
        <Button disabled={generating} type="button" variant="outline" onClick={onGenerate}>
          <RefreshCw aria-hidden="true" className="size-4" />
          {generating ? 'Gerando...' : 'Gerar novos codigos'}
        </Button>
        <Button disabled={disabling} type="button" variant="danger" onClick={onDisable}>
          <ShieldOff aria-hidden="true" className="size-4" />
          {disabling ? 'Desativando...' : 'Desativar MFA'}
        </Button>
      </div>
    </section>
  );
}

function StartMfaSection({ starting, onStart }: { starting: boolean; onStart: () => void }) {
  return (
    <section className="grid gap-5 rounded-lg border border-border bg-bg-elevated p-5">
      <div className="flex items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary-50 text-primary">
          <KeyRound aria-hidden="true" className="size-6" />
        </div>
        <div>
          <h3 className="font-semibold">Aplicativo autenticador</h3>
          <p className="mt-1 text-sm leading-6 text-text-muted">
            Compativel com Google Authenticator, Microsoft Authenticator e 1Password.
          </p>
        </div>
      </div>
      <Button className="w-fit" disabled={starting} type="button" onClick={onStart}>
        <ShieldCheck aria-hidden="true" className="size-4" />
        {starting ? 'Preparando...' : 'Configurar autenticador'}
      </Button>
    </section>
  );
}

interface SetupMfaSectionProps {
  code: string;
  copied: boolean;
  setup: MfaSetup;
  verifying: boolean;
  onCodeChange: (code: string) => void;
  onCopy: () => void;
  onSubmit: (event: FormEvent) => void;
}

function SetupMfaSection(props: SetupMfaSectionProps) {
  return (
    <section className="grid gap-6 rounded-lg border border-border bg-bg-elevated p-5">
      <div className="grid gap-5 sm:grid-cols-[224px_1fr] sm:items-start">
        <img
          alt="QR code para configurar o autenticador"
          className="aspect-square w-56 rounded-md border border-border bg-white p-2"
          height="224"
          src={props.setup.qrCode}
          width="224"
        />
        <div className="grid gap-3">
          <h3 className="font-semibold">Escaneie o QR code</h3>
          <p className="text-sm leading-6 text-text-muted">
            Se nao puder escanear, informe esta chave manualmente no aplicativo.
          </p>
          <div className="flex min-w-0 items-center gap-2 rounded-md border border-border bg-bg p-2">
            <code className="min-w-0 flex-1 break-all text-sm">{props.setup.segredo}</code>
            <Button
              aria-label="Copiar chave"
              className="shrink-0 px-3"
              title="Copiar chave"
              type="button"
              variant="ghost"
              onClick={props.onCopy}
            >
              {props.copied ? (
                <Check aria-hidden="true" className="size-4" />
              ) : (
                <Clipboard aria-hidden="true" className="size-4" />
              )}
            </Button>
          </div>
        </div>
      </div>

      <form className="grid max-w-sm gap-4 border-t border-border pt-5" onSubmit={props.onSubmit}>
        <label className="grid gap-2 text-sm font-medium" htmlFor="codigo-ativacao-mfa">
          Codigo de 6 digitos
          <input
            autoComplete="one-time-code"
            className="min-h-12 rounded-md border border-border bg-bg px-3 text-center text-xl font-semibold outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-100"
            id="codigo-ativacao-mfa"
            inputMode="numeric"
            maxLength={6}
            pattern="[0-9]{6}"
            placeholder="000000"
            value={props.code}
            onChange={(event) =>
              props.onCodeChange(event.target.value.replace(/\D/g, '').slice(0, 6))
            }
          />
        </label>
        <Button disabled={props.verifying} type="submit">
          <ShieldCheck aria-hidden="true" className="size-4" />
          {props.verifying ? 'Ativando...' : 'Ativar MFA'}
        </Button>
      </form>
    </section>
  );
}

export interface SettingsContentProps {
  code: string;
  copied: boolean;
  disabling: boolean;
  generating: boolean;
  mfaActive: boolean;
  recoveryCodes?: string[];
  setup?: MfaSetup;
  starting: boolean;
  verifying: boolean;
  onCodeChange: (code: string) => void;
  onComplete: () => void;
  onCopyRecoveryCodes: () => void;
  onCopySecret: () => void;
  onDisable: () => void;
  onGenerate: () => void;
  onStart: () => void;
  onVerify: (event: FormEvent) => void;
}

export function SettingsContent(props: SettingsContentProps) {
  if (props.recoveryCodes) {
    return (
      <RecoveryCodesSection
        codes={props.recoveryCodes}
        copied={props.copied}
        onComplete={props.onComplete}
        onCopy={props.onCopyRecoveryCodes}
      />
    );
  }
  if (props.mfaActive) {
    return (
      <ActiveMfaSection
        disabling={props.disabling}
        generating={props.generating}
        onDisable={props.onDisable}
        onGenerate={props.onGenerate}
      />
    );
  }
  if (!props.setup) {
    return <StartMfaSection starting={props.starting} onStart={props.onStart} />;
  }
  return (
    <SetupMfaSection
      code={props.code}
      copied={props.copied}
      setup={props.setup}
      verifying={props.verifying}
      onCodeChange={props.onCodeChange}
      onCopy={props.onCopySecret}
      onSubmit={props.onVerify}
    />
  );
}
