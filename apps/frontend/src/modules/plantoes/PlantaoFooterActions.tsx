import type { Plantao, Usuario } from '@quero-cuidar/shared';
import { CreditCard, Star, X } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';

interface PlantaoFooterActionsProps {
  plantao: Plantao;
  usuario: Usuario;
  canCancel: boolean;
  isCancelling: boolean;
  onCancel: () => void;
}

export function PlantaoFooterActions({
  plantao,
  usuario,
  canCancel,
  isCancelling,
  onCancel,
}: PlantaoFooterActionsProps) {
  return (
    <div className="flex flex-wrap gap-3">
      <Button asChild variant="ghost">
        <Link to="/plantoes">Voltar</Link>
      </Button>
      {usuario.tipo === 'familia' && ['agendado', 'cancelado'].includes(plantao.status) && (
        <Button asChild>
          <Link to={`/plantoes/${plantao.id}/pagar`}>
            <CreditCard aria-hidden="true" className="size-4" />
            Pagamento
          </Link>
        </Button>
      )}
      {canCancel && (
        <Button disabled={isCancelling} variant="danger" onClick={onCancel}>
          <X aria-hidden="true" className="size-4" />
          Cancelar plantao
        </Button>
      )}
      {plantao.status === 'finalizado' && (
        <Button asChild variant="outline">
          <Link to={`/plantoes/${plantao.id}/avaliar`}>
            <Star aria-hidden="true" className="size-4" />
            Avaliar experiencia
          </Link>
        </Button>
      )}
    </div>
  );
}
