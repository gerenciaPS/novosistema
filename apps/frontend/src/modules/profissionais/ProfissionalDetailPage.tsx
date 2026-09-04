import type { ProfissionalPublico } from '@quero-cuidar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BriefcaseBusiness, Heart, MapPin, Star, UserRound } from 'lucide-react';
import { Link, Navigate, useParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import { ProfessionalReputationSection } from '@/modules/avaliacoes/ProfessionalReputationSection';
import { ScoreStars } from '@/modules/avaliacoes/ScoreStars';
import { SeloBadge } from '@/modules/avaliacoes/SeloBadge';
import { useAuthStore } from '@/stores/auth-store';
import { professionalTypeName } from './ProfessionalCard';
import {
  detalharProfissional,
  desfavoritarProfissional,
  favoritarProfissional,
} from './profissionais-api';

function ProfilePhoto({ profissional }: { profissional: ProfissionalPublico }) {
  if (!profissional.fotoUrl) return <UserRound aria-hidden="true" className="size-12" />;
  return (
    <img
      alt={`Foto de ${profissional.nomeCompleto}`}
      className="size-full object-cover"
      src={profissional.fotoUrl}
    />
  );
}

function Availability({ profissional }: { profissional: ProfissionalPublico }) {
  if (!profissional.participaPlantoes) {
    return (
      <section className="border-t border-border pt-5">
        <h3 className="font-semibold">Acompanhamento multidisciplinar</h3>
        <p className="mt-1 text-sm text-text-muted">
          Este profissional nao participa da escala regular de plantoes.
        </p>
      </section>
    );
  }
  const value = profissional.valorHora
    ? `Valor base: R$ ${profissional.valorHora.toFixed(2)} por hora.`
    : `Valor base: R$ ${profissional.valorPlantao?.toFixed(2)} por plantao.`;
  return (
    <section className="flex flex-col gap-4 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h3 className="font-semibold">Disponivel para plantoes</h3>
        <p className="mt-1 text-sm text-text-muted">{value}</p>
      </div>
      <Button disabled>Convidar para plantao</Button>
    </section>
  );
}

function ProfileContent({
  profissional,
  favorito,
  favoritePending,
  onFavorite,
}: {
  profissional: ProfissionalPublico;
  favorito: boolean;
  favoritePending: boolean;
  onFavorite: () => void;
}) {
  return (
    <div className="grid gap-7">
      <Link className="text-sm font-medium text-primary hover:underline" to="/buscar">
        Voltar para a busca
      </Link>
      <header className="grid gap-5 border-b border-border pb-6 sm:grid-cols-[8rem_1fr_auto] sm:items-start">
        <div className="flex size-32 items-center justify-center overflow-hidden rounded-md bg-primary-50 text-primary">
          <ProfilePhoto profissional={profissional} />
        </div>
        <div>
          <p className="text-sm font-medium uppercase text-primary">
            {professionalTypeName(profissional)}
          </p>
          <h2 className="mt-2 text-3xl font-semibold leading-tight">{profissional.nomeCompleto}</h2>
          <div className="mt-2">
            <SeloBadge selo={profissional.selo} />
          </div>
          {profissional.especialidade && (
            <p className="mt-2 text-text-muted">{profissional.especialidade}</p>
          )}
          <div className="mt-4 flex flex-wrap gap-4 text-sm text-text-muted">
            <span className="inline-flex items-center gap-1">
              <MapPin aria-hidden="true" className="size-4" />
              {profissional.cidade}/{profissional.uf}
            </span>
            <span className="inline-flex items-center gap-1">
              <Star aria-hidden="true" className="sr-only" />
              <ScoreStars score={profissional.score} />
            </span>
            <span className="inline-flex items-center gap-1">
              <BriefcaseBusiness aria-hidden="true" className="size-4" />
              {profissional.experienciaAnos} anos de experiencia
            </span>
          </div>
        </div>
        <Button disabled={favoritePending} variant="outline" onClick={onFavorite}>
          <Heart
            aria-hidden="true"
            className={favorito ? 'size-4 fill-danger text-danger' : 'size-4'}
          />
          {favorito ? 'Favoritado' : 'Favoritar'}
        </Button>
      </header>
      <section className="grid gap-3">
        <h3 className="text-lg font-semibold">Apresentacao</h3>
        <p className="max-w-4xl leading-7">{profissional.bio}</p>
        <p className="max-w-4xl leading-7 text-text-muted">{profissional.modoTrabalho}</p>
      </section>
      <section className="grid gap-4 border-y border-border py-5 md:grid-cols-2">
        <div>
          <h3 className="font-semibold">Formacao</h3>
          <p className="mt-2 text-sm leading-6">{profissional.formacao}</p>
        </div>
        <div>
          <h3 className="font-semibold">Experiencia profissional</h3>
          <p className="mt-2 text-sm leading-6">{profissional.experienciaProfissional}</p>
        </div>
      </section>
      <section className="grid gap-5 md:grid-cols-3">
        <div>
          <h3 className="font-semibold">Casos clinicos</h3>
          <p className="mt-2 text-sm text-text-muted">
            {profissional.casosClinicos.join(', ') || 'Nao informado'}
          </p>
        </div>
        <div>
          <h3 className="font-semibold">Cursos</h3>
          <p className="mt-2 text-sm text-text-muted">
            {profissional.cursos.join(', ') || 'Nao informado'}
          </p>
        </div>
        <div>
          <h3 className="font-semibold">Locais de trabalho</h3>
          <p className="mt-2 text-sm text-text-muted">
            {profissional.locaisTrabalho.join(', ') || 'Nao informado'}
          </p>
        </div>
      </section>
      <ProfessionalReputationSection profissionalId={profissional.usuarioId} />
      <Availability profissional={profissional} />
    </div>
  );
}

export function ProfissionalDetailPage() {
  const { profissionalId } = useParams();
  const usuario = useAuthStore((state) => state.usuario);
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['profissional', profissionalId],
    queryFn: () => detalharProfissional(profissionalId!),
    enabled: Boolean(profissionalId),
  });
  const favoriteMutation = useMutation({
    mutationFn: async () => {
      const action = query.data?.favorito ? desfavoritarProfissional : favoritarProfissional;
      await action(profissionalId!);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['profissional', profissionalId] });
      await queryClient.invalidateQueries({ queryKey: ['profissionais'] });
    },
  });

  if (!usuario) return <Navigate replace to="/login" />;
  if (usuario.tipo !== 'familia') return <Navigate replace to="/painel" />;
  const error = query.error
    ? getApiErrorMessage(query.error, 'Nao foi possivel carregar este perfil.')
    : undefined;
  if (query.isLoading) return <p className="text-text-muted">Carregando perfil...</p>;
  if (error)
    return (
      <p className="text-danger" role="alert">
        {error}
      </p>
    );
  if (!query.data) return null;
  return (
    <ProfileContent
      favoritePending={favoriteMutation.isPending}
      favorito={query.data.favorito}
      profissional={query.data.profissional}
      onFavorite={() => favoriteMutation.mutate()}
    />
  );
}
