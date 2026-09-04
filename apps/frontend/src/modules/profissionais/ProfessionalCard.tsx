import type { ResultadoBuscaProfissional } from '@quero-cuidar/shared';
import { Heart, MapPin, Star, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { ScoreStars } from '@/modules/avaliacoes/ScoreStars';
import { SeloBadge } from '@/modules/avaliacoes/SeloBadge';

const typeNames = {
  cuidador: 'Cuidador(a)',
  tecnico: 'Tecnico(a) de enfermagem',
  enfermeiro: 'Enfermeiro(a)',
  assistente: 'Equipe multidisciplinar',
};

const assistantNames: Record<string, string> = {
  medico: 'Medico(a)',
  fisioterapeuta: 'Fisioterapeuta',
  terapeuta_ocupacional: 'Terapeuta ocupacional',
  psicologo: 'Psicologo(a)',
  nutricionista: 'Nutricionista',
  fonoaudiologo: 'Fonoaudiologo(a)',
  gerontologo: 'Gerontologo(a)',
  outro: 'Outro profissional assistente',
};

export function professionalTypeName(result: ResultadoBuscaProfissional['profissional']) {
  if (result.tipo !== 'assistente') return typeNames[result.tipo];
  return assistantNames[result.profissaoAssistente ?? ''] ?? typeNames.assistente;
}

function Price({ result }: { result: ResultadoBuscaProfissional['profissional'] }) {
  if (result.valorHora) return <span>R$ {result.valorHora.toFixed(2)}/hora</span>;
  if (result.valorPlantao) return <span>R$ {result.valorPlantao.toFixed(2)}/plantao</span>;
  return <span>Valor informado no contato</span>;
}

function availabilityLabel(result: ResultadoBuscaProfissional) {
  if (!result.profissional.participaPlantoes) return 'Acompanhamento assistencial';
  if (result.disponivel) return 'Disponivel';
  return result.motivoIndisponibilidade === 'conflito_agenda'
    ? 'Conflito de agenda'
    : 'Fora da disponibilidade';
}

export function ProfessionalCard({
  result,
  onFavorite,
  favoritePending,
  experienciaBuscada,
}: {
  result: ResultadoBuscaProfissional;
  onFavorite: (result: ResultadoBuscaProfissional) => void;
  favoritePending: boolean;
  experienciaBuscada?: string;
}) {
  const { profissional } = result;
  return (
    <article className="grid gap-4 rounded-md border border-border bg-bg-elevated p-4 sm:grid-cols-[5rem_1fr_auto] sm:items-start">
      <div className="flex size-20 items-center justify-center overflow-hidden rounded-md bg-primary-50 text-primary">
        {profissional.fotoUrl ? (
          <img
            alt={`Foto de ${profissional.nomeCompleto}`}
            className="size-full object-cover"
            src={profissional.fotoUrl}
          />
        ) : (
          <UserRound aria-hidden="true" className="size-9" />
        )}
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{profissional.nomeCompleto}</h3>
          <SeloBadge selo={profissional.selo} />
          <span
            className={
              result.disponivel
                ? 'rounded bg-success/10 px-2 py-1 text-xs font-medium text-success'
                : 'rounded bg-bg px-2 py-1 text-xs font-medium text-text-muted'
            }
          >
            {availabilityLabel(result)}
          </span>
          {experienciaBuscada && (
            <span
              className="rounded bg-primary-50 px-2 py-1 text-xs font-medium text-primary"
              title="Compatibilidade baseada nas informações declaradas pelo profissional"
            >
              Experiência compatível
            </span>
          )}
        </div>
        <p className="mt-1 text-sm font-medium text-primary">
          {professionalTypeName(profissional)}
        </p>
        {profissional.especialidade && (
          <p className="mt-1 text-sm text-text-muted">{profissional.especialidade}</p>
        )}
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-text-muted">
          <span className="inline-flex items-center gap-1">
            <MapPin aria-hidden="true" className="size-4" />
            {result.distanciaKm?.toFixed(1)} km
          </span>
          <span className="inline-flex items-center gap-1">
            <Star aria-hidden="true" className="sr-only" />
            <ScoreStars score={profissional.score} />
          </span>
          <Price result={profissional} />
        </div>
        <p className="mt-3 line-clamp-2 text-sm leading-6">{profissional.bio}</p>
      </div>
      <div className="flex gap-2 sm:flex-col">
        <Button
          aria-label={result.favorito ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          disabled={favoritePending}
          size="sm"
          title={result.favorito ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          variant="outline"
          onClick={() => onFavorite(result)}
        >
          <Heart
            aria-hidden="true"
            className={result.favorito ? 'size-4 fill-danger text-danger' : 'size-4'}
          />
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link to={`/profissionais/${profissional.usuarioId}`}>Ver perfil</Link>
        </Button>
      </div>
    </article>
  );
}
