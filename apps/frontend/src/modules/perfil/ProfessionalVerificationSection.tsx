import type { PerfilProfissional } from '@quero-cuidar/shared';
import { FileCheck2, UserRoundPen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProfessionalMediaFlow } from './ProfessionalMediaFlow';

export function ProfessionalVerificationSection({
  perfil,
  onEdit,
}: {
  perfil: PerfilProfissional;
  onEdit: () => void;
}) {
  return (
    <div className="grid gap-4">
      {perfil.perfilCompleto && (
        <div className="mx-auto flex w-full max-w-4xl flex-wrap gap-2 border-b border-border pb-4">
          <Button variant="outline" onClick={() => onEdit()}>
            <UserRoundPen aria-hidden="true" className="size-4" />
            Editar dados profissionais
          </Button>
          <Button disabled>
            <FileCheck2 aria-hidden="true" className="size-4" />
            Verificação e documentos
          </Button>
        </div>
      )}
      <ProfessionalMediaFlow perfil={perfil} />
    </div>
  );
}
