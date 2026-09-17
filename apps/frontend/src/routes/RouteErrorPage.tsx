import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';

interface RouteErrorPageProps {
  returnTo?: string;
}

export function RouteErrorPage({ returnTo = '/painel' }: RouteErrorPageProps) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-4 py-8 text-text">
      <section
        aria-labelledby="route-error-title"
        className="w-full max-w-lg rounded-lg border border-border bg-bg-elevated p-6 sm:p-8"
      >
        <p className="text-sm font-semibold text-primary">Quero Cuidar</p>
        <h1 id="route-error-title" className="mt-3 text-2xl font-semibold">
          Esta página não carregou
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-text-muted">
          Pode ter ocorrido uma falha temporária de conexão. Atualize a página para tentar novamente.
          Sua conta e os dados já salvos continuam preservados.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => window.location.reload()}>Atualizar página</Button>
          <Button asChild variant="outline">
            <Link to={returnTo}>Voltar</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
