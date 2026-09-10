import type { InteressePlantao } from '@quero-cuidar/shared';

export function PlantaoInterestStatus({
  status,
}: {
  status: InteressePlantao['status'] | null | undefined;
}) {
  if (!status) return null;
  return (
    <section className="rounded-md border border-success/30 bg-success/10 p-4" role="status">
      <h3 className="font-semibold">Interesse enviado</h3>
      <p className="mt-1 text-sm text-text">
        A família já recebeu sua manifestação. Situação: {status}.
      </p>
    </section>
  );
}
