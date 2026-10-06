import { useQuery } from '@tanstack/react-query';
import { BellRing, CalendarClock, Stethoscope } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { listarPlantoes } from '@/modules/plantoes/plantao-api';
import { formatDateTime } from '@/modules/plantoes/plantao-format';

export function ProfessionalDashboard({ usuarioId }: { usuarioId: string }) {
  const plantoesQuery = useQuery({
    queryKey: ['plantoes'],
    queryFn: listarPlantoes,
  });
  const plantoes = plantoesQuery.data ?? [];
  const proximoPlantao = plantoes.find(
    (plantao) =>
      plantao.profissionalId === usuarioId &&
      plantao.status === 'agendado' &&
      new Date(plantao.inicio) > new Date(),
  );
  const convites = plantoes.filter(
    (plantao) => plantao.profissionalId === usuarioId && plantao.status === 'convite_enviado',
  ).length;
  const oportunidades = plantoes.filter(
    (plantao) =>
      plantao.tipoSolicitacao === 'demanda_aberta' &&
      ['vago', 'interesse_manifestado'].includes(plantao.status) &&
      !plantao.profissionalId,
  ).length;

  return (
    <section className="grid gap-4 md:grid-cols-3" aria-label="Resumo profissional">
      <article className="grid gap-3 rounded-lg border border-border border-l-2 border-l-primary bg-bg-elevated p-4">
        <div className="flex items-center gap-2">
          <CalendarClock aria-hidden="true" className="size-5 text-primary" />
          <h3 className="font-semibold">Próximo plantão</h3>
        </div>
        {proximoPlantao ? (
          <>
            <p className="font-medium">{proximoPlantao.pacienteNome}</p>
            <p className="text-sm text-text-muted">{formatDateTime(proximoPlantao.inicio)}</p>
            <Button asChild size="sm" variant="outline">
              <Link to={`/plantoes/${proximoPlantao.id}`}>Abrir plantão</Link>
            </Button>
          </>
        ) : (
          <p className="text-sm text-text-muted">Nenhum plantão confirmado no momento.</p>
        )}
      </article>
      <article className="grid gap-3 rounded-lg border border-border border-l-2 border-l-warning bg-bg-elevated p-4">
        <div className="flex items-center gap-2">
          <BellRing aria-hidden="true" className="size-5 text-warning" />
          <h3 className="font-semibold">Convites aguardando resposta</h3>
        </div>
        <p className="text-2xl font-semibold">{convites}</p>
        <Button asChild size="sm" variant="outline">
          <Link to="/plantoes?filtro=convites">Revisar convites</Link>
        </Button>
      </article>
      <article className="grid gap-3 rounded-lg border border-border border-l-2 border-l-secondary bg-bg-elevated p-4">
        <div className="flex items-center gap-2">
          <Stethoscope aria-hidden="true" className="size-5 text-secondary" />
          <h3 className="font-semibold">Oportunidades abertas</h3>
        </div>
        <p className="text-2xl font-semibold">{oportunidades}</p>
        <Button asChild size="sm" variant="outline">
          <Link to="/plantoes?filtro=oportunidades">Ver oportunidades</Link>
        </Button>
      </article>
    </section>
  );
}
