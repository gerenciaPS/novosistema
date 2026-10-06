import { ArrowRight, ArrowUp, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

import type { PerfilProfissional } from '@quero-cuidar/shared';
import { useQueryClient } from '@tanstack/react-query';

import { Button } from '@/components/ui/button';
import { refreshSession } from '@/lib/api';
import { ProfessionalDocuments } from './ProfessionalDocuments';
import { ProfessionalPhotoCapture } from './ProfessionalPhotoCapture';
import { ProfessionalVideoCapture } from './ProfessionalVideoCapture';

export function ProfessionalMediaFlow({ perfil }: { perfil: PerfilProfissional }) {
  const queryClient = useQueryClient();

  async function update(updated: PerfilProfissional) {
    queryClient.setQueryData(['perfil'], updated);
    await refreshSession();
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      <header className="grid gap-2" id="verificacoes-profissional">
        <p className="text-sm font-medium uppercase text-primary">Verificacao profissional</p>
        <h2 className="text-3xl font-semibold leading-tight">
          {perfil.perfilCompleto ? 'Perfil profissional verificado' : 'Confirme sua identidade'}
        </h2>
        <p className="max-w-3xl leading-7 text-text-muted">
          Seus arquivos ficam privados e o perfil permanece fora da busca enquanto houver
          pendencias.
        </p>
      </header>

      {perfil.perfilCompleto && (
        <div className="flex items-center gap-3 border-y border-success/30 bg-success/10 p-4 text-success">
          <CheckCircle2 aria-hidden="true" className="size-6" />
          <p className="font-medium">Todos os documentos obrigatórios foram aprovados.</p>
        </div>
      )}

      <div className="flex items-center gap-3 border-y border-border py-4 text-sm text-text-muted">
        <ShieldCheck aria-hidden="true" className="size-5 shrink-0 text-primary" />
        <span>
          {perfil.pendencias.length} pendência(s) para liberar o perfil. Arquivos enviados passam
          por análise antes da publicação.
        </span>
      </div>

      <ProfessionalPhotoCapture perfil={perfil} onUploaded={(value) => void update(value)} />
      <ProfessionalVideoCapture perfil={perfil} onUploaded={(value) => void update(value)} />
      <ProfessionalDocuments perfil={perfil} onUploaded={(value) => void update(value)} />

      <section className="flex flex-col gap-3 border-t border-border py-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-text-muted">
          {perfil.perfilCompleto
            ? 'Cadastro completo. Voce ja pode acessar o painel.'
            : 'Conclua as pendencias obrigatorias para finalizar o cadastro.'}
        </p>
        {perfil.perfilCompleto ? (
          <Button asChild>
            <Link to="/painel">
              Finalizar cadastro
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </Button>
        ) : (
          <Button asChild variant="outline">
            <a href="#verificacoes-profissional">
              Continuar cadastro
              <ArrowUp aria-hidden="true" className="size-4" />
            </a>
          </Button>
        )}
      </section>
    </div>
  );
}
