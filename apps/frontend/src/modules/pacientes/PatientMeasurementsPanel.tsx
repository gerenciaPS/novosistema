import type { MedicaoPaciente } from '@quero-cuidar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/auth-api';
import {
  criarMedicaoPaciente,
  excluirMedicaoPaciente,
  listarMedicoesPaciente,
} from './paciente-api';

function MeasurementChart({
  items,
  field,
  label,
  unit,
}: {
  items: MedicaoPaciente[];
  field: 'peso' | 'altura';
  label: string;
  unit: string;
}) {
  const values = items.filter((item) => item[field] !== undefined);
  if (values.length === 0)
    return <p className="text-sm text-text-muted">Sem dados de {label.toLowerCase()}.</p>;
  const numbers = values.map((item) => item[field] as number);
  const dates = values.map((item) => Date.parse(`${item.medidaEm}T12:00:00Z`));
  const min = Math.min(...numbers);
  const max = Math.max(...numbers);
  const range = max - min || 1;
  const firstDate = Math.min(...dates);
  const dateRange = Math.max(...dates) - firstDate || 1;
  const points = values
    .map((item, index) => {
      const x = values.length === 1 ? 50 : 5 + ((dates[index]! - firstDate) / dateRange) * 90;
      const y = max === min ? 50 : 85 - (((item[field] as number) - min) / range) * 70;
      return `${x},${y}`;
    })
    .join(' ');
  return (
    <figure className="grid gap-2">
      <figcaption className="text-sm font-semibold">{label}</figcaption>
      <svg
        aria-label={`${label}: de ${min} a ${max} ${unit}`}
        className="h-40 w-full overflow-visible"
        role="img"
        viewBox="0 0 100 100"
      >
        <line className="stroke-border" strokeWidth="0.7" x1="5" x2="95" y1="85" y2="85" />
        <polyline
          className={field === 'peso' ? 'fill-none stroke-primary' : 'fill-none stroke-info'}
          points={points}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
        {values.map((item, index) => {
          const x = values.length === 1 ? 50 : 5 + ((dates[index]! - firstDate) / dateRange) * 90;
          const y = max === min ? 50 : 85 - (((item[field] as number) - min) / range) * 70;
          return (
            <circle
              aria-label={`${item.medidaEm}: ${item[field]} ${unit}`}
              className={field === 'peso' ? 'fill-primary' : 'fill-info'}
              cx={x}
              cy={y}
              key={item.id}
              r="2.5"
            />
          );
        })}
      </svg>
    </figure>
  );
}

export function PatientMeasurementsPanel({ pacienteId }: { pacienteId: string }) {
  const queryClient = useQueryClient();
  const hoje = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(new Date());
  const [medidaEm, setMedidaEm] = useState(hoje);
  const [peso, setPeso] = useState('');
  const [altura, setAltura] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const queryKey = ['paciente', pacienteId, 'medicoes'];
  const query = useQuery({ queryKey, queryFn: () => listarMedicoesPaciente(pacienteId) });
  const create = useMutation({
    mutationFn: () =>
      criarMedicaoPaciente(pacienteId, {
        medidaEm,
        peso: peso ? Number(peso) : undefined,
        altura: altura ? Number(altura) : undefined,
        observacoes,
      }),
    onSuccess: async () => {
      setPeso('');
      setAltura('');
      setObservacoes('');
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => excluirMedicaoPaciente(pacienteId, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (peso || altura) create.mutate();
  }
  const error = query.error || create.error || remove.error;
  const items = query.data ?? [];

  return (
    <section className="grid gap-5 border-y border-border py-5" aria-labelledby="medicoes-title">
      <div>
        <h3 className="font-semibold" id="medicoes-title">
          Evolução de peso e altura
        </h3>
        <p className="mt-1 text-sm text-text-muted">Acompanhe medições ao longo do tempo.</p>
      </div>
      <form className="grid gap-3 sm:grid-cols-4 sm:items-end" onSubmit={submit}>
        <label className="grid gap-1 text-sm">
          Data
          <input
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            required
            max={hoje}
            type="date"
            value={medidaEm}
            onChange={(event) => setMedidaEm(event.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm">
          Peso (kg)
          <input
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            inputMode="decimal"
            max="500"
            min="0.1"
            step="0.1"
            type="number"
            value={peso}
            onChange={(event) => setPeso(event.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm">
          Altura (m)
          <input
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            inputMode="decimal"
            max="3"
            min="0.1"
            step="0.01"
            type="number"
            value={altura}
            onChange={(event) => setAltura(event.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm sm:col-span-3">
          Observações
          <input
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            maxLength={500}
            placeholder="Opcional"
            value={observacoes}
            onChange={(event) => setObservacoes(event.target.value)}
          />
        </label>
        <Button disabled={create.isPending || (!peso && !altura)} type="submit">
          <Plus aria-hidden="true" className="size-4" />
          Adicionar medição
        </Button>
      </form>
      {error && (
        <p className="text-sm text-danger" role="alert">
          {getApiErrorMessage(error, 'Não foi possível atualizar as medições.')}
        </p>
      )}
      {query.isLoading && <p className="text-sm text-text-muted">Carregando medições...</p>}
      {items.length > 0 && (
        <>
          <div className="grid gap-5 md:grid-cols-2">
            <MeasurementChart field="peso" items={items} label="Peso" unit="kg" />
            <MeasurementChart field="altura" items={items} label="Altura" unit="m" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-2">Data</th>
                  <th>Peso</th>
                  <th>Altura</th>
                  <th>Observações</th>
                  <th>
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...items].reverse().map((item) => (
                  <tr className="border-b border-border" key={item.id}>
                    <td className="py-2">
                      {new Date(`${item.medidaEm}T12:00:00`).toLocaleDateString('pt-BR')}
                    </td>
                    <td>{item.peso ? `${item.peso} kg` : '—'}</td>
                    <td>{item.altura ? `${item.altura} m` : '—'}</td>
                    <td>{item.observacoes || '—'}</td>
                    <td className="text-right">
                      <Button
                        aria-label={`Excluir medição de ${item.medidaEm}`}
                        size="sm"
                        type="button"
                        variant="ghost"
                        onClick={() => remove.mutate(item.id)}
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {!query.isLoading && items.length === 0 && (
        <p className="text-sm text-text-muted">Nenhuma medição registrada.</p>
      )}
    </section>
  );
}
