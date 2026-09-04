import { ClipboardPen, LogIn, LogOut } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';

export function PresenceActionLinks({ plantaoId, status }: { plantaoId: string; status: string }) {
  if (status === 'agendado') {
    return (
      <Button asChild>
        <Link to={`/plantoes/${plantaoId}/checkin`}>
          <LogIn aria-hidden="true" className="size-4" />
          Fazer check-in
        </Link>
      </Button>
    );
  }
  if (status === 'em_andamento') {
    return (
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link to={`/plantoes/${plantaoId}/prontuario`}>
            <ClipboardPen aria-hidden="true" className="size-4" />
            Preencher prontuario
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to={`/plantoes/${plantaoId}/checkout`}>
            <LogOut aria-hidden="true" className="size-4" />
            Fazer check-out
          </Link>
        </Button>
      </div>
    );
  }
  return null;
}
