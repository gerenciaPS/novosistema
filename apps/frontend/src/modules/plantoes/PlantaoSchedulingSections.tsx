import type { Plantao, Usuario } from '@quero-cuidar/shared';

import { PlantaoRecurrenceSection } from './PlantaoRecurrenceSection';
import { PlantaoReschedulingSection } from './PlantaoReschedulingSection';

interface Props {
  plantao: Plantao;
  usuario: Usuario;
}

export function PlantaoSchedulingSections({ plantao, usuario }: Props) {
  return (
    <>
      <PlantaoReschedulingSection plantao={plantao} usuario={usuario} />
      <PlantaoRecurrenceSection plantao={plantao} usuario={usuario} />
    </>
  );
}
