import { localTestServices } from './test-user';

export async function getLocalReschedulingState(plantaoId: string) {
  const { client } = localTestServices();
  const [plantaoResult, requestsResult] = await Promise.all([
    client
      .from('plantoes')
      .select('inicio,fim,valor_bruto,duracao_horas,status')
      .eq('id', plantaoId)
      .single<{
        inicio: string;
        fim: string;
        valor_bruto: number;
        duracao_horas: number;
        status: string;
      }>(),
    client
      .from('solicitacoes_reagendamento_plantao')
      .select('inicio_proposto,fim_proposto,status')
      .eq('plantao_id', plantaoId)
      .order('criado_em', { ascending: true })
      .returns<Array<{ inicio_proposto: string; fim_proposto: string; status: string }>>(),
  ]);
  if (plantaoResult.error) throw plantaoResult.error;
  if (requestsResult.error) throw requestsResult.error;
  return {
    start: new Date(plantaoResult.data.inicio).toISOString(),
    end: new Date(plantaoResult.data.fim).toISOString(),
    value: Number(plantaoResult.data.valor_bruto),
    durationHours: Number(plantaoResult.data.duracao_horas),
    status: plantaoResult.data.status,
    requests: (requestsResult.data ?? []).map((item) => ({
      start: new Date(item.inicio_proposto).toISOString(),
      end: new Date(item.fim_proposto).toISOString(),
      status: item.status,
    })),
  };
}

export async function getLocalRecurrenceState(plantaoId: string) {
  const { client } = localTestServices();
  const baseResult = await client
    .from('plantoes')
    .select('serie_id')
    .eq('id', plantaoId)
    .single<{ serie_id: string | null }>();
  if (baseResult.error) throw baseResult.error;

  const seriesResult = await client
    .from('series_plantoes')
    .select('id,status,intervalo_dias,total_ocorrencias')
    .eq('plantao_base_id', plantaoId)
    .order('criado_em', { ascending: false })
    .limit(1)
    .maybeSingle<{
      id: string;
      status: string;
      intervalo_dias: number;
      total_ocorrencias: number;
    }>();
  if (seriesResult.error) throw seriesResult.error;
  if (!seriesResult.data) return { linkedToBase: false, series: null, occurrences: [] };

  const occurrencesResult = await client
    .from('plantoes')
    .select('numero_ocorrencia,inicio,fim,valor_bruto,duracao_horas,status')
    .eq('serie_id', seriesResult.data.id)
    .order('numero_ocorrencia', { ascending: true })
    .returns<
      Array<{
        numero_ocorrencia: number;
        inicio: string;
        fim: string;
        valor_bruto: number;
        duracao_horas: number;
        status: string;
      }>
    >();
  if (occurrencesResult.error) throw occurrencesResult.error;
  return {
    linkedToBase: baseResult.data.serie_id === seriesResult.data.id,
    series: {
      status: seriesResult.data.status,
      intervalDays: seriesResult.data.intervalo_dias,
      totalOccurrences: seriesResult.data.total_ocorrencias,
    },
    occurrences: (occurrencesResult.data ?? []).map((item) => ({
      number: item.numero_ocorrencia,
      start: new Date(item.inicio).toISOString(),
      end: new Date(item.fim).toISOString(),
      value: Number(item.valor_bruto),
      durationHours: Number(item.duracao_horas),
      status: item.status,
    })),
  };
}
