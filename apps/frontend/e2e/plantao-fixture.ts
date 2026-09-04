import {
  localBackendPost,
  localTestServices,
  loginLocalTestUser,
  type TestUser,
} from './test-user';

export async function seedLocalScheduledPlantao(
  family: TestUser,
  professional: TestUser,
  withinPresenceWindow = true,
  dayOffset = 30,
) {
  const { client } = localTestServices();
  const { data: patient, error: patientError } = await client
    .from('pacientes')
    .select('id')
    .eq('familia_id', family.id)
    .is('deletado_em', null)
    .single<{ id: string }>();
  if (patientError || !patient) throw patientError ?? new Error('Paciente E2E nao encontrado.');

  const [familyToken, professionalToken] = await Promise.all([
    loginLocalTestUser(family),
    loginLocalTestUser(professional),
  ]);
  const futureStart = new Date(Date.now() + dayOffset * 24 * 60 * 60 * 1000);
  const futureEnd = new Date(futureStart.getTime() + 8 * 60 * 60 * 1000);
  const created = await localBackendPost<{ data: { id: string } }>('/plantoes', familyToken, {
    pacienteId: patient.id,
    tipoSolicitacao: 'demanda_aberta',
    modoEscala: 'livre',
    inicio: futureStart.toISOString(),
    fim: futureEnd.toISOString(),
    valorBruto: 280,
    aceitarRiscoTrabalhista: false,
  });
  const plantaoId = created.data.id;
  await localBackendPost(`/plantoes/${plantaoId}/manifestar-interesse`, professionalToken, {
    mensagem: 'Disponibilidade confirmada para o teste operacional.',
  });
  await localBackendPost(`/plantoes/${plantaoId}/selecionar/${professional.id}`, familyToken, {});

  if (withinPresenceWindow) {
    // Mantem check-in e check-out simultaneamente dentro das janelas reais de 15/30 minutos.
    const { error: windowError } = await client
      .from('plantoes')
      .update({
        inicio: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
        fim: new Date(Date.now() + 2 * 60 * 1000).toISOString(),
      })
      .eq('id', plantaoId)
      .eq('status', 'agendado');
    if (windowError) throw windowError;
  }
  return plantaoId;
}

export async function seedLocalDirectInvite(
  family: TestUser,
  professional: TestUser,
  dayOffset: number,
) {
  const { client } = localTestServices();
  const { data: patient, error: patientError } = await client
    .from('pacientes')
    .select('id')
    .eq('familia_id', family.id)
    .is('deletado_em', null)
    .single<{ id: string }>();
  if (patientError || !patient) throw patientError ?? new Error('Paciente E2E nao encontrado.');
  const familyToken = await loginLocalTestUser(family);
  const start = new Date(Date.now() + dayOffset * 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 8 * 60 * 60 * 1000);
  const created = await localBackendPost<{ data: { id: string } }>('/plantoes', familyToken, {
    pacienteId: patient.id,
    profissionalId: professional.id,
    tipoSolicitacao: 'convite_direto',
    modoEscala: 'livre',
    inicio: start.toISOString(),
    fim: end.toISOString(),
    valorBruto: 300,
    aceitarRiscoTrabalhista: false,
  });
  return created.data.id;
}

export async function seedLocalPendingPayment(plantaoId: string, familyId: string) {
  const { client } = localTestServices();
  const { data: plantao, error: plantaoError } = await client
    .from('plantoes')
    .select('valor_bruto,taxa_plataforma,valor_liquido')
    .eq('id', plantaoId)
    .single<{ valor_bruto: number; taxa_plataforma: number; valor_liquido: number }>();
  if (plantaoError || !plantao) throw plantaoError ?? new Error('Plantao E2E nao encontrado.');
  const { error } = await client.from('pagamentos').insert({
    plantao_id: plantaoId,
    asaas_cobranca_id: `pay_e2e_${plantaoId}`,
    asaas_external_reference: `e2e:${plantaoId}`,
    asaas_customer_id: `cus_e2e_${familyId}`,
    metodo: 'PIX',
    valor_bruto: plantao.valor_bruto,
    taxa_plataforma: plantao.taxa_plataforma,
    valor_liquido: plantao.valor_liquido,
    status: 'PENDING',
    integracao_status: 'pronto',
    invoice_url: 'https://sandbox.asaas.test/invoice/e2e',
    pix_qr_code:
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    pix_copia_cola: `PIX-E2E-${plantaoId}`,
  });
  if (error) throw error;
}

export async function confirmLocalPayment(plantaoId: string) {
  const { client } = localTestServices();
  const { error } = await client
    .from('pagamentos')
    .update({ status: 'CONFIRMED', pago_em: new Date().toISOString() })
    .eq('plantao_id', plantaoId);
  if (error) throw error;
}

export async function removeLocalPresenceMedia(userId: string, plantaoId: string) {
  const { client } = localTestServices();
  for (const tipo of ['checkin', 'checkout']) {
    const directory = `${userId}/${plantaoId}/${tipo}`;
    const { data, error } = await client.storage.from('checkins').list(directory);
    if (error) throw error;
    const paths = (data ?? []).map((item) => `${directory}/${item.name}`);
    if (paths.length) {
      const { error: removeError } = await client.storage.from('checkins').remove(paths);
      if (removeError) throw removeError;
    }
  }
}

export async function removeLocalPlantaoFixture(plantaoId: string) {
  const { client } = localTestServices();
  const evaluations = await client.from('avaliacoes').delete().eq('plantao_id', plantaoId);
  if (evaluations.error) throw evaluations.error;
  const payments = await client.from('pagamentos').delete().eq('plantao_id', plantaoId);
  if (payments.error) throw payments.error;
  const plantao = await client.from('plantoes').delete().eq('id', plantaoId);
  if (plantao.error) throw plantao.error;
}

export async function getLocalPlantaoOperationalState(plantaoId: string) {
  const { client } = localTestServices();
  const [plantaoResult, eventsResult, recordResult] = await Promise.all([
    client.from('plantoes').select('status').eq('id', plantaoId).single<{ status: string }>(),
    client
      .from('eventos_presenca')
      .select('tipo')
      .eq('plantao_id', plantaoId)
      .order('registrado_em', { ascending: true })
      .returns<Array<{ tipo: string }>>(),
    client
      .from('prontuarios_minimos')
      .select('status,completo,assinatura_hash,finalizado_em')
      .eq('plantao_id', plantaoId)
      .single<{
        status: string;
        completo: boolean;
        assinatura_hash: string | null;
        finalizado_em: string | null;
      }>(),
  ]);
  if (plantaoResult.error) throw plantaoResult.error;
  if (eventsResult.error) throw eventsResult.error;
  if (recordResult.error) throw recordResult.error;
  return {
    plantaoStatus: plantaoResult.data.status,
    eventTypes: (eventsResult.data ?? []).map((item) => item.tipo),
    prontuarioStatus: recordResult.data.status,
    prontuarioCompleto: recordResult.data.completo,
    assinaturaRegistrada: Boolean(recordResult.data.assinatura_hash),
    finalizado: Boolean(recordResult.data.finalizado_em),
  };
}

export async function getLocalPostCareState(plantaoId: string) {
  const { client } = localTestServices();
  const [paymentResult, evaluationResult] = await Promise.all([
    client
      .from('pagamentos')
      .select('status,confirmacao_checkin_status,pago_em')
      .eq('plantao_id', plantaoId)
      .single<{
        status: string;
        confirmacao_checkin_status: string;
        pago_em: string | null;
      }>(),
    client
      .from('avaliacoes')
      .select('tipo,nota,comentario_publico,comentario_privado')
      .eq('plantao_id', plantaoId)
      .single<{
        tipo: string;
        nota: number;
        comentario_publico: string | null;
        comentario_privado: string | null;
      }>(),
  ]);
  if (paymentResult.error) throw paymentResult.error;
  if (evaluationResult.error) throw evaluationResult.error;
  return {
    paymentStatus: paymentResult.data.status,
    checkinConfirmation: paymentResult.data.confirmacao_checkin_status,
    paid: Boolean(paymentResult.data.pago_em),
    evaluationType: evaluationResult.data.tipo,
    score: Number(evaluationResult.data.nota),
    publicComment: evaluationResult.data.comentario_publico,
    privateComment: evaluationResult.data.comentario_privado,
  };
}

export async function getLocalNegotiationState(plantaoId: string) {
  const { client } = localTestServices();
  const [plantaoResult, negotiationsResult] = await Promise.all([
    client
      .from('plantoes')
      .select('status,valor_bruto,tipo_solicitacao,profissional_id')
      .eq('id', plantaoId)
      .single<{
        status: string;
        valor_bruto: number;
        tipo_solicitacao: string;
        profissional_id: string | null;
      }>(),
    client
      .from('negociacoes_plantao')
      .select('rodada,proponente,valor_proposto,status')
      .eq('plantao_id', plantaoId)
      .order('rodada', { ascending: true })
      .returns<
        Array<{
          rodada: number;
          proponente: string;
          valor_proposto: number;
          status: string;
        }>
      >(),
  ]);
  if (plantaoResult.error) throw plantaoResult.error;
  if (negotiationsResult.error) throw negotiationsResult.error;
  return {
    plantaoStatus: plantaoResult.data.status,
    valorBruto: Number(plantaoResult.data.valor_bruto),
    requestType: plantaoResult.data.tipo_solicitacao,
    professionalId: plantaoResult.data.profissional_id,
    rounds: (negotiationsResult.data ?? []).map((item) => ({
      rodada: item.rodada,
      proponente: item.proponente,
      valor: Number(item.valor_proposto),
      status: item.status,
    })),
  };
}

export async function getLocalExceptionalPresenceState(plantaoId: string) {
  const { client } = localTestServices();
  const [plantaoResult, requestsResult, eventsResult] = await Promise.all([
    client.from('plantoes').select('status').eq('id', plantaoId).single<{ status: string }>(),
    client
      .from('solicitacoes_checkin_excepcional')
      .select('tipo,status')
      .eq('plantao_id', plantaoId)
      .order('solicitado_em', { ascending: true })
      .returns<Array<{ tipo: string; status: string }>>(),
    client
      .from('eventos_presenca')
      .select('tipo')
      .eq('plantao_id', plantaoId)
      .order('registrado_em', { ascending: true })
      .returns<Array<{ tipo: string }>>(),
  ]);
  if (plantaoResult.error) throw plantaoResult.error;
  if (requestsResult.error) throw requestsResult.error;
  if (eventsResult.error) throw eventsResult.error;
  return {
    plantaoStatus: plantaoResult.data.status,
    requests: requestsResult.data ?? [],
    eventTypes: (eventsResult.data ?? []).map((item) => item.tipo),
  };
}
