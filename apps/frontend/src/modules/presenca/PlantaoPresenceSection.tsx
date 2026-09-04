import type { Plantao, Usuario } from '@quero-cuidar/shared';

import { PresenceActionLinks } from './PresenceActionLinks';
import { SolicitacoesPresencaPanel } from './SolicitacoesPresencaPanel';

export function PlantaoPresenceSection({
  plantao,
  usuario,
}: {
  plantao: Plantao;
  usuario: Usuario;
}) {
  return (
    <>
      {plantao.profissionalId === usuario.id ? (
        <PresenceActionLinks plantaoId={plantao.id} status={plantao.status} />
      ) : null}
      {usuario.tipo === 'familia' ? <SolicitacoesPresencaPanel plantaoId={plantao.id} /> : null}
    </>
  );
}
