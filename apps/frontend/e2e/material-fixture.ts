import { localTestServices, type TestUser } from './test-user';

export async function getLocalPatientId(family: TestUser) {
  const { client } = localTestServices();
  const result = await client
    .from('pacientes')
    .select('id')
    .eq('familia_id', family.id)
    .is('deletado_em', null)
    .single<{ id: string }>();
  if (result.error) throw result.error;
  return result.data.id;
}

export async function getLocalMaterialState(patientId: string, name: string) {
  const { client } = localTestServices();
  const materialResult = await client
    .from('materiais')
    .select('id,nome,quantidade,unidade,preco_unitario,recompra_intervalo_dias,proxima_recompra_em')
    .eq('paciente_id', patientId)
    .eq('nome', name)
    .is('deletado_em', null)
    .single<{
      id: string;
      nome: string;
      quantidade: number;
      unidade: string;
      preco_unitario: number | null;
      recompra_intervalo_dias: number | null;
      proxima_recompra_em: string | null;
    }>();
  if (materialResult.error) throw materialResult.error;
  const consumptionsResult = await client
    .from('consumos_material')
    .select('quantidade_consumida,profissional_id,plantao_id')
    .eq('material_id', materialResult.data.id)
    .returns<
      Array<{ quantidade_consumida: number; profissional_id: string; plantao_id: string }>
    >();
  if (consumptionsResult.error) throw consumptionsResult.error;
  const consumed = (consumptionsResult.data ?? []).reduce(
    (total, item) => total + Number(item.quantidade_consumida),
    0,
  );
  return {
    id: materialResult.data.id,
    name: materialResult.data.nome,
    purchased: Number(materialResult.data.quantidade),
    remaining: Number(materialResult.data.quantidade) - consumed,
    unit: materialResult.data.unidade,
    unitPrice:
      materialResult.data.preco_unitario === null
        ? null
        : Number(materialResult.data.preco_unitario),
    repurchaseIntervalDays: materialResult.data.recompra_intervalo_dias,
    nextRepurchase: materialResult.data.proxima_recompra_em,
    consumptions: (consumptionsResult.data ?? []).map((item) => ({
      quantity: Number(item.quantidade_consumida),
      professionalId: item.profissional_id,
      plantaoId: item.plantao_id,
    })),
  };
}

export async function removeLocalMaterialFixture(materialId: string) {
  const { client } = localTestServices();
  const alerts = await client.from('alertas_materiais').delete().eq('material_id', materialId);
  if (alerts.error) throw alerts.error;
  const consumptions = await client
    .from('consumos_material')
    .delete()
    .eq('material_id', materialId);
  if (consumptions.error) throw consumptions.error;
  const material = await client.from('materiais').delete().eq('id', materialId);
  if (material.error) throw material.error;
}
