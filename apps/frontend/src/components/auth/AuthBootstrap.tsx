import { LoaderCircle } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

import { MfaRequiredError, refreshSession } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';

export function AuthBootstrap({ children }: { children: ReactNode }) {
  const initialized = useAuthStore((state) => state.initialized);

  useEffect(() => {
    let active = true;

    void refreshSession()
      .catch((error: unknown) => {
        if (!(error instanceof MfaRequiredError)) useAuthStore.getState().clearSession();
      })
      .finally(() => {
        if (active) useAuthStore.getState().setInitialized(true);
      });

    return () => {
      active = false;
    };
  }, []);

  if (!initialized) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg text-text">
        <LoaderCircle aria-label="Carregando sessao" className="size-7 animate-spin text-primary" />
      </div>
    );
  }

  return children;
}
