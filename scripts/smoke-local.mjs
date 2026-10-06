import fs from 'node:fs';
import { createRequire } from 'node:module';

const requireFrontend = createRequire(new URL('../apps/frontend/package.json', import.meta.url));
const { createClient } = requireFrontend('@supabase/supabase-js');

function readEnv(file) {
  return Object.fromEntries(
    fs
      .readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .filter((line) => /^[A-Za-z_][A-Za-z0-9_]*=/.test(line))
      .map((line) => {
        const index = line.indexOf('=');
        return [line.slice(0, index), line.slice(index + 1)];
      }),
  );
}

const env = readEnv('apps/backend/.env');
const supabaseUrl = env.SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = env.SUPABASE_ANON_KEY;
const apiUrl = process.env.SMOKE_API_URL ?? 'http://127.0.0.1:3000/api/v1';
for (const url of [supabaseUrl, apiUrl]) {
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname)) {
    throw new Error('O smoke recusa executar fora do ambiente local.');
  }
}
const suffix = String(Date.now());
const email = `integracao.${suffix}@example.test`;
const professionalEmail = `profissional.integracao.${suffix}@example.test`;
const destinationEmail = `familia.destino.${suffix}@example.test`;
const password = 'Teste#Integracao2026';
const cpfBase = suffix.slice(-9).padStart(9, '1');
function cpfDigit(value, initialWeight) {
  const total = [...value].reduce(
    (sum, digit, index) => sum + Number(digit) * (initialWeight - index),
    0,
  );
  const remainder = total % 11;
  return remainder < 2 ? '0' : String(11 - remainder);
}
function cpfFromBase(base) {
  const firstDigit = cpfDigit(base, 10);
  return `${base}${firstDigit}${cpfDigit(`${base}${firstDigit}`, 11)}`;
}
const cpf = cpfFromBase(cpfBase);
const professionalCpf = cpfFromBase(String((Number(cpfBase) + 1) % 1_000_000_000).padStart(9, '1'));
const destinationCpf = cpfFromBase(String((Number(cpfBase) + 2) % 1_000_000_000).padStart(9, '1'));
const transferPatientCpf = cpfFromBase(
  String((Number(cpfBase) + 3) % 1_000_000_000).padStart(9, '1'),
);
const results = [];
const mediaObjects = [];
let userId;
let professionalId;
let destinationUserId;
let transferPatientId;
let patientId;
let shiftId;
const extraShiftIds = [];

async function request(url, options = {}, expected = [200]) {
  const response = await fetch(url, options);
  const responseText = await response.text();
  let body = null;
  if (responseText) {
    try {
      body = JSON.parse(responseText);
    } catch {
      body = responseText;
    }
  }
  if (!expected.includes(response.status)) {
    throw new Error(
      `${options.method ?? 'GET'} ${url} -> ${response.status}: ${JSON.stringify(body)}`,
    );
  }
  return { body, status: response.status };
}

async function confirmarNotificacaoRealtime(accessToken, usuarioId, titulo, criarNotificacao) {
  const client = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  await client.realtime.setAuth(accessToken);
  let channel;
  let iniciouCriacao = false;
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error('Timeout da notificacao Realtime.')),
        15_000,
      );
      const concluir = (callback) => {
        clearTimeout(timeout);
        callback();
      };
      channel = client
        .channel(`smoke-notificacoes-${suffix}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notificacoes',
            filter: `usuario_id=eq.${usuarioId}`,
          },
          (payload) => {
            if (payload.new?.titulo === titulo) concluir(resolve);
          },
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED' && !iniciouCriacao) {
            iniciouCriacao = true;
            setTimeout(
              () => void criarNotificacao().catch((error) => concluir(() => reject(error))),
              1_500,
            );
          }
          if (['CHANNEL_ERROR', 'TIMED_OUT'].includes(status)) {
            concluir(() => reject(new Error(`Canal Realtime indisponivel: ${status}`)));
          }
        });
    });
  } finally {
    if (channel) await client.removeChannel(channel);
    client.realtime.disconnect();
  }
}

const jsonHeaders = { 'content-type': 'application/json' };
const serviceHeaders = {
  ...jsonHeaders,
  apikey: serviceKey,
  authorization: `Bearer ${serviceKey}`,
};

try {
  const created = await request(
    `${supabaseUrl}/auth/v1/admin/users`,
    {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
        user_metadata: { tipo: 'familia', aceite_termos: true },
      }),
    },
    [200],
  );
  userId = created.body.id;
  results.push('usuario_auth_criado');

  const professional = await request(
    `${supabaseUrl}/auth/v1/admin/users`,
    {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify({
        email: professionalEmail,
        password,
        email_confirm: true,
        user_metadata: { tipo: 'cuidador', aceite_termos: true },
      }),
    },
    [200],
  );
  professionalId = professional.body.id;
  results.push('profissional_sintetico');

  const destinationFamily = await request(
    `${supabaseUrl}/auth/v1/admin/users`,
    {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify({
        email: destinationEmail,
        password,
        email_confirm: true,
        user_metadata: { tipo: 'familia', aceite_termos: true },
      }),
    },
    [200],
  );
  destinationUserId = destinationFamily.body.id;

  const login = await request(`${apiUrl}/auth/login`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ email, senha: password }),
  });
  const accessToken = login.body.data.accessToken;
  const authHeaders = { ...jsonHeaders, authorization: `Bearer ${accessToken}` };
  const familySupabaseHeaders = {
    ...jsonHeaders,
    apikey: anonKey,
    authorization: `Bearer ${accessToken}`,
  };
  results.push('login_backend');

  const familyProfile = await request(`${apiUrl}/perfil/familia`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      nomeCompleto: 'Familia Integracao',
      cpf,
      rg: `MG${suffix.slice(-8)}`,
      dataNascimento: '1985-05-20',
      telefone: '31999999999',
      cep: '30140071',
      logradouro: 'Avenida Afonso Pena',
      numero: '100',
      complemento: '',
      bairro: 'Funcionarios',
      cidade: 'Belo Horizonte',
      uf: 'MG',
      nomePai: 'Pai Integracao',
      nomeMae: 'Mae Integracao',
      contatoEmergencia1Nome: 'Contato Primario',
      contatoEmergencia1Telefone: '31988888888',
      contatoEmergencia2Nome: 'Contato Secundario',
      contatoEmergencia2Telefone: '31977777777',
      comoFicouSabendo: 'busca_internet',
    }),
  });
  const loadedFamilyProfile = await request(`${apiUrl}/perfil`, { headers: authHeaders });
  if (familyProfile.body.data.usuarioId !== userId || loadedFamilyProfile.body.data.cpf !== cpf) {
    throw new Error('Perfil familiar autenticado divergente.');
  }
  results.push('perfil_familia_rls');

  const destinationLogin = await request(`${apiUrl}/auth/login`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ email: destinationEmail, senha: password }),
  });
  const destinationAccessToken = destinationLogin.body.data.accessToken;
  const destinationHeaders = {
    ...jsonHeaders,
    authorization: `Bearer ${destinationAccessToken}`,
  };
  const destinationSupabaseHeaders = {
    ...jsonHeaders,
    apikey: anonKey,
    authorization: `Bearer ${destinationAccessToken}`,
  };
  await request(`${apiUrl}/perfil/familia`, {
    method: 'POST',
    headers: destinationHeaders,
    body: JSON.stringify({
      nomeCompleto: 'Familia Destino Integracao',
      cpf: destinationCpf,
      rg: `SP${suffix.slice(-8)}`,
      dataNascimento: '1987-06-20',
      telefone: '11999999999',
      cep: '01001000',
      logradouro: 'Praca da Se',
      numero: '10',
      complemento: '',
      bairro: 'Se',
      cidade: 'Sao Paulo',
      uf: 'SP',
      nomePai: 'Pai Destino',
      nomeMae: 'Mae Destino',
      contatoEmergencia1Nome: 'Contato Destino Um',
      contatoEmergencia1Telefone: '11988888888',
      contatoEmergencia2Nome: 'Contato Destino Dois',
      contatoEmergencia2Telefone: '11977777777',
      comoFicouSabendo: 'indicacao',
    }),
  });

  const professionalLogin = await request(`${apiUrl}/auth/login`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ email: professionalEmail, senha: password }),
  });
  const professionalAccessToken = professionalLogin.body.data.accessToken;
  const professionalHeaders = {
    ...jsonHeaders,
    authorization: `Bearer ${professionalAccessToken}`,
  };
  const professionalSupabaseHeaders = {
    ...jsonHeaders,
    apikey: anonKey,
    authorization: `Bearer ${professionalAccessToken}`,
  };

  const initialProfessionalProfile = await request(`${apiUrl}/perfil/profissional`, {
    method: 'POST',
    headers: professionalHeaders,
    body: JSON.stringify({
      tipo: 'cuidador',
      categoriaAtuacao: 'plantao',
      profissao: 'cuidador',
      nomeCompleto: 'Profissional Integracao',
      cpf: professionalCpf,
      rg: `MG${suffix.slice(-8)}`,
      dataNascimento: '1990-04-12',
      telefone: '31999999998',
      cep: '30140071',
      logradouro: 'Avenida Afonso Pena',
      numero: '100',
      complemento: '',
      bairro: 'Funcionarios',
      cidade: 'Belo Horizonte',
      uf: 'MG',
      formacao: 'Curso profissional de cuidado de idosos',
      experienciaAnos: 5,
      experienciaProfissional:
        'Experiencia em cuidado domiciliar de pessoas idosas e apoio integral as familias.',
      locaisTrabalho: ['Residencia particular'],
      casosClinicos: ['Mobilidade reduzida'],
      cursos: ['Primeiros socorros'],
      referenciasProfissionais: [
        {
          nome: 'Referencia Integracao',
          vinculo: 'Supervisora',
          telefone: '31988887777',
          email: '',
        },
      ],
      bio: 'Profissional dedicada ao cuidado humanizado, seguro e organizado da rotina de pessoas idosas em ambiente domiciliar.',
      modoTrabalho:
        'Rotina organizada, registro das atividades e comunicacao diaria com a familia.',
      valorHora: 45,
      raioAtuacaoKm: 50,
      disponibilidade: [{ dia: 'segunda', inicio: '00:00', fim: '23:59' }],
    }),
  });
  if (
    initialProfessionalProfile.body.data.usuarioId !== professionalId ||
    initialProfessionalProfile.body.data.perfilCompleto
  ) {
    throw new Error('Estado inicial do perfil profissional divergente.');
  }

  async function uploadProfessionalMedia(input, content) {
    const ticket = await request(`${apiUrl}/perfil/midias/upload-url`, {
      method: 'POST',
      headers: professionalHeaders,
      body: JSON.stringify(input),
    });
    const { bucket, path, token } = ticket.body.data;
    if (!path.startsWith(`${professionalId}/`)) {
      throw new Error('Ticket de midia saiu da pasta do profissional.');
    }
    await request(
      `${supabaseUrl}/storage/v1/object/upload/sign/${bucket}/${path}?token=${encodeURIComponent(token)}`,
      {
        method: 'PUT',
        headers: {
          apikey: anonKey,
          authorization: `Bearer ${professionalAccessToken}`,
          'content-type': input.mimeType,
          'x-upsert': 'false',
        },
        body: content,
      },
      [200],
    );
    mediaObjects.push({ bucket, path });
    return request(`${apiUrl}/perfil/midias/confirmar`, {
      method: 'POST',
      headers: professionalHeaders,
      body: JSON.stringify({ ...input, path }),
    });
  }

  await uploadProfessionalMedia(
    { tipo: 'foto_ao_vivo', mimeType: 'image/jpeg', tamanhoBytes: 4 },
    new Uint8Array([255, 216, 255, 217]),
  );
  await uploadProfessionalMedia(
    {
      tipo: 'video_apresentacao',
      mimeType: 'video/mp4',
      tamanhoBytes: 4,
      duracaoSegundos: 60,
    },
    new Uint8Array([0, 0, 0, 0]),
  );
  for (const tipoDocumento of [
    'identificacao_frente',
    'identificacao_verso',
    'comprovante_endereco',
  ]) {
    await uploadProfessionalMedia(
      { tipo: 'documento', tipoDocumento, mimeType: 'application/pdf', tamanhoBytes: 4 },
      new Uint8Array([37, 80, 68, 70]),
    );
  }
  const profileAwaitingReview = await request(`${apiUrl}/perfil`, {
    headers: professionalHeaders,
  });
  if (
    profileAwaitingReview.body.data.perfilCompleto ||
    !profileAwaitingReview.body.data.documentos.every(
      (documento) => documento.status === 'em_analise',
    )
  ) {
    throw new Error('Documentos enviados foram liberados sem revisao administrativa.');
  }
  await request(
    `${supabaseUrl}/rest/v1/documentos_profissional?usuario_id=eq.${professionalId}`,
    {
      method: 'PATCH',
      headers: serviceHeaders,
      body: JSON.stringify({ status: 'aprovado', motivo_rejeicao: null }),
    },
    [204],
  );
  await request(
    `${supabaseUrl}/rest/v1/usuarios?id=eq.${professionalId}`,
    {
      method: 'PATCH',
      headers: serviceHeaders,
      body: JSON.stringify({ perfil_completo: true }),
    },
    [204],
  );
  const completedProfessionalProfile = await request(`${apiUrl}/perfil`, {
    headers: professionalHeaders,
  });
  if (
    !completedProfessionalProfile.body.data.perfilCompleto ||
    !completedProfessionalProfile.body.data.fotoUrl ||
    !completedProfessionalProfile.body.data.videoApresentacaoUrl
  ) {
    throw new Error('Midias nao concluiram o perfil profissional.');
  }

  const familyCannotReadProfessional = await request(
    `${supabaseUrl}/rest/v1/perfis_profissional?usuario_id=eq.${professionalId}`,
    { headers: familySupabaseHeaders },
  );
  const professionalCannotReadFamily = await request(
    `${supabaseUrl}/rest/v1/perfis_familia?usuario_id=eq.${userId}`,
    { headers: professionalSupabaseHeaders },
  );
  if (familyCannotReadProfessional.body.length || professionalCannotReadFamily.body.length) {
    throw new Error('RLS de perfis permitiu leitura cruzada.');
  }
  await request(
    `${supabaseUrl}/rest/v1/perfis_profissional?usuario_id=eq.${professionalId}`,
    {
      method: 'PATCH',
      headers: serviceHeaders,
      body: JSON.stringify({ latitude: -19.9191, longitude: -43.9386 }),
    },
    [204],
  );
  results.push('perfil_profissional_midias_rls');

  const me = await request(`${apiUrl}/auth/me`, { headers: authHeaders });
  if (me.body.data.id !== userId || me.body.data.tipo !== 'familia') {
    throw new Error('Perfil autenticado divergente.');
  }
  results.push('auth_me');

  await request(
    `${supabaseUrl}/rest/v1/rpc/definir_meu_status_mfa`,
    {
      method: 'POST',
      headers: familySupabaseHeaders,
      body: JSON.stringify({ p_ativo: false }),
    },
    [200, 204],
  );
  const invalidRecoveryCode = await request(
    `${supabaseUrl}/rest/v1/rpc/consumir_meu_codigo_recuperacao_mfa`,
    {
      method: 'POST',
      headers: familySupabaseHeaders,
      body: JSON.stringify({ p_hash: 'a'.repeat(64) }),
    },
  );
  if (invalidRecoveryCode.body !== false) {
    throw new Error('Codigo de recuperacao inexistente foi aceito.');
  }
  results.push('mfa_estado_codigos_rls');

  const patient = await request(
    `${apiUrl}/pacientes`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        nomeCompleto: 'Paciente Integracao',
        cpf,
        rg: `RG${suffix.slice(-8)}`,
        dataNascimento: '1950-01-15',
        sexo: 'feminino',
        cep: '30140071',
        logradouro: 'Avenida Afonso Pena',
        numero: '100',
        complemento: '',
        bairro: 'Funcionarios',
        cidade: 'Belo Horizonte',
        uf: 'MG',
        motivoCuidado: 'Validacao automatizada local do cuidado.',
        diagnostico: '',
        planoSaude: '',
        medicoAssistente: '',
        alergias: '',
        medicamentosUso: '',
        responsavelNome: 'Responsavel Teste',
        responsavelParentesco: 'Filha',
        contatoEmergencia1Nome: 'Contato Teste',
        contatoEmergencia1Telefone: '31999999999',
        contatoEmergencia2Nome: '',
        contatoEmergencia2Telefone: '',
        tipoProntuario: 'tipo1',
      }),
    },
    [201],
  );
  patientId = patient.body.data.id;
  await request(
    `${supabaseUrl}/rest/v1/pacientes?id=eq.${patientId}`,
    {
      method: 'PATCH',
      headers: serviceHeaders,
      body: JSON.stringify({ latitude: -19.9191, longitude: -43.9386 }),
    },
    [204],
  );

  const patientPhotoInput = { mimeType: 'image/jpeg', tamanhoBytes: 4 };
  const patientPhotoTicket = await request(`${apiUrl}/pacientes/${patientId}/foto/upload-url`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify(patientPhotoInput),
  });
  const patientPhoto = patientPhotoTicket.body.data;
  if (!patientPhoto.path.startsWith(`${userId}/${patientId}/`)) {
    throw new Error('Ticket da foto do paciente saiu da pasta privada da familia.');
  }
  await request(
    `${supabaseUrl}/storage/v1/object/upload/sign/${patientPhoto.bucket}/${patientPhoto.path}?token=${encodeURIComponent(patientPhoto.token)}`,
    {
      method: 'PUT',
      headers: {
        apikey: anonKey,
        authorization: `Bearer ${accessToken}`,
        'content-type': patientPhotoInput.mimeType,
        'x-upsert': 'false',
      },
      body: new Uint8Array([255, 216, 255, 217]),
    },
    [200],
  );
  mediaObjects.push({ bucket: patientPhoto.bucket, path: patientPhoto.path });
  const patientWithPhoto = await request(`${apiUrl}/pacientes/${patientId}/foto/confirmar`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ ...patientPhotoInput, path: patientPhoto.path }),
  });
  if (!patientWithPhoto.body.data.fotoUrl?.includes('/storage/v1/object/sign/fotos-pacientes/')) {
    throw new Error('Foto do paciente nao retornou URL privada assinada.');
  }
  const patientWithoutPhoto = await request(`${apiUrl}/pacientes/${patientId}/foto`, {
    method: 'DELETE',
    headers: authHeaders,
  });
  if (patientWithoutPhoto.body.data.fotoUrl !== null) {
    throw new Error('Referencia da foto do paciente nao foi removida.');
  }
  results.push('foto_paciente_privada_rls');

  const measurement = await request(
    `${apiUrl}/pacientes/${patientId}/medicoes`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        medidaEm: '2026-06-15',
        peso: 69.5,
        altura: 1.65,
        observacoes: 'Medição do smoke test.',
      }),
    },
    [201],
  );
  const measurementId = measurement.body.data.id;
  const measurements = await request(`${apiUrl}/pacientes/${patientId}/medicoes`, {
    headers: authHeaders,
  });
  if (!measurements.body.data.some((item) => item.id === measurementId && item.peso === 69.5)) {
    throw new Error('Medição longitudinal não apareceu no histórico autenticado.');
  }
  const professionalCannotReadMeasurements = await request(
    `${supabaseUrl}/rest/v1/medicoes_paciente?paciente_id=eq.${patientId}`,
    { headers: professionalSupabaseHeaders },
  );
  if (professionalCannotReadMeasurements.body.length) {
    throw new Error('RLS permitiu leitura das medições por outra conta.');
  }
  const futureMeasurement = await request(
    `${apiUrl}/pacientes/${patientId}/medicoes`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ medidaEm: '2999-01-01', peso: 70 }),
    },
    [400],
  );
  if (futureMeasurement.body.error?.code !== 'VALIDACAO_FALHOU') {
    throw new Error('Data futura de medição não foi recusada corretamente.');
  }
  await request(
    `${apiUrl}/pacientes/${patientId}/medicoes/${measurementId}`,
    { method: 'DELETE', headers: authHeaders },
    [204],
  );
  results.push('medicoes_paciente_rls');

  async function uploadPresencePhoto(plantaoId, tipo) {
    const ticket = await request(
      `${apiUrl}/plantoes/${plantaoId}/presenca/upload`,
      {
        method: 'POST',
        headers: professionalHeaders,
        body: JSON.stringify({ tipo, mimeType: 'image/jpeg', tamanhoBytes: 4 }),
      },
      [201],
    );
    const { bucket, path, token } = ticket.body.data;
    if (!path.startsWith(`${professionalId}/${plantaoId}/${tipo}/`)) {
      throw new Error('Ticket de presenca saiu da pasta autenticada esperada.');
    }
    await request(
      `${supabaseUrl}/storage/v1/object/upload/sign/${bucket}/${path}?token=${encodeURIComponent(token)}`,
      {
        method: 'PUT',
        headers: {
          apikey: anonKey,
          authorization: `Bearer ${professionalAccessToken}`,
          'content-type': 'image/jpeg',
          'x-upsert': 'false',
        },
        body: new Uint8Array([255, 216, 255, 217]),
      },
      [200],
    );
    mediaObjects.push({ bucket, path });
    return path;
  }

  const patients = await request(`${apiUrl}/pacientes`, { headers: authHeaders });
  if (!patients.body.data.some((item) => item.id === patientId)) {
    throw new Error('Paciente nao apareceu na listagem autenticada.');
  }
  await request(`${apiUrl}/pacientes/${patientId}`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ responsavelParentesco: 'Responsavel legal' }),
  });
  results.push('paciente_crud_rls');

  const search = await request(
    `${apiUrl}/profissionais/buscar?pacienteId=${patientId}&distanciaMaxKm=50`,
    { headers: authHeaders },
  );
  const foundProfessional = search.body.data.find(
    (item) => item.profissional.usuarioId === professionalId,
  );
  if (!foundProfessional || foundProfessional.distanciaKm > 50) {
    throw new Error('Profissional nao apareceu na busca por distancia.');
  }
  const experienceSearch = await request(
    `${apiUrl}/profissionais/buscar?pacienteId=${patientId}&distanciaMaxKm=50&experiencia=Mobilidade`,
    { headers: authHeaders },
  );
  if (!experienceSearch.body.data.some((item) => item.profissional.usuarioId === professionalId)) {
    throw new Error('Busca full-text nao encontrou a experiencia clinica declarada.');
  }
  const incompatibleExperienceSearch = await request(
    `${apiUrl}/profissionais/buscar?pacienteId=${patientId}&distanciaMaxKm=50&experiencia=Alzheimer`,
    { headers: authHeaders },
  );
  if (
    incompatibleExperienceSearch.body.data.some(
      (item) => item.profissional.usuarioId === professionalId,
    )
  ) {
    throw new Error('Busca full-text retornou experiencia clinica incompativel.');
  }
  results.push('busca_experiencia_clinica_fts');
  const professionalDetail = await request(`${apiUrl}/profissionais/${professionalId}`, {
    headers: authHeaders,
  });
  if (professionalDetail.body.data.profissional.nomeCompleto !== 'Profissional Integracao') {
    throw new Error('Detalhe publico do profissional divergente.');
  }
  if (
    JSON.stringify(professionalDetail.body.data).includes(professionalCpf) ||
    'rg' in professionalDetail.body.data.profissional ||
    'telefone' in professionalDetail.body.data.profissional
  ) {
    throw new Error('Detalhe publico expos dado privado do profissional.');
  }
  await request(
    `${apiUrl}/favoritos/${professionalId}`,
    { method: 'POST', headers: authHeaders },
    [204],
  );
  await request(
    `${apiUrl}/favoritos/${professionalId}`,
    { method: 'POST', headers: authHeaders },
    [204],
  );
  const favorites = await request(`${apiUrl}/favoritos`, { headers: authHeaders });
  if (!favorites.body.data.some((item) => item.usuarioId === professionalId)) {
    throw new Error('Profissional nao apareceu nos favoritos.');
  }
  await request(
    `${apiUrl}/favoritos/${professionalId}`,
    { method: 'DELETE', headers: authHeaders },
    [204],
  );
  const favoritesAfterDelete = await request(`${apiUrl}/favoritos`, { headers: authHeaders });
  if (favoritesAfterDelete.body.data.some((item) => item.usuarioId === professionalId)) {
    throw new Error('Favorito removido permaneceu visivel.');
  }
  results.push('busca_detalhe_favoritos_rls');

  await request(
    `${supabaseUrl}/rest/v1/taxas_plataforma?selo=eq.prata`,
    {
      method: 'PATCH',
      headers: familySupabaseHeaders,
      body: JSON.stringify({ percentual: 0.01 }),
    },
    [401, 403],
  );

  await request(
    `${supabaseUrl}/rest/v1/perfis_profissional?usuario_id=eq.${professionalId}`,
    {
      method: 'PATCH',
      headers: serviceHeaders,
      body: JSON.stringify({ selo_presenca: 'prata' }),
    },
    [204],
  );

  const shift = await request(
    `${apiUrl}/plantoes`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        pacienteId: patientId,
        profissionalId: professionalId,
        tipoSolicitacao: 'convite_direto',
        modoEscala: 'livre',
        inicio: '2026-07-20T09:00:00.000-03:00',
        fim: '2026-07-20T17:00:00.000-03:00',
        valorBruto: 200,
      }),
    },
    [201],
  );
  shiftId = shift.body.data.id;
  const acceptedDirectShift = await request(`${apiUrl}/plantoes/${shiftId}/aceitar`, {
    method: 'POST',
    headers: professionalHeaders,
  });
  if (
    acceptedDirectShift.body.data.status !== 'agendado' ||
    acceptedDirectShift.body.data.taxaSelo !== 'sem_selo' ||
    acceptedDirectShift.body.data.taxaPercentual !== 0.15 ||
    acceptedDirectShift.body.data.taxaPolitica !== 'selo_versionada'
  ) {
    throw new Error('Aceite nao usou a reputacao recalculada no snapshot da taxa.');
  }
  results.push('plantao_convite_direto_atomico');

  const openDemand = await request(
    `${apiUrl}/plantoes`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        pacienteId: patientId,
        tipoSolicitacao: 'demanda_aberta',
        modoEscala: 'livre',
        inicio: '2026-07-21T09:00:00.000-03:00',
        fim: '2026-07-21T17:00:00.000-03:00',
        valorBruto: 220,
      }),
    },
    [201],
  );
  const openDemandId = openDemand.body.data.id;
  extraShiftIds.push(openDemandId);
  const interest = await request(
    `${apiUrl}/plantoes/${openDemandId}/manifestar-interesse`,
    {
      method: 'POST',
      headers: professionalHeaders,
      body: JSON.stringify({ mensagem: 'Disponivel para o atendimento.' }),
    },
    [201],
  );
  const interested = await request(`${apiUrl}/plantoes/${openDemandId}/interessados`, {
    headers: authHeaders,
  });
  if (!interested.body.data.some((item) => item.id === interest.body.data.id)) {
    throw new Error('Interesse profissional nao apareceu para a familia.');
  }
  await request(
    `${supabaseUrl}/rest/v1/perfis_profissional?usuario_id=eq.${professionalId}`,
    {
      method: 'PATCH',
      headers: serviceHeaders,
      body: JSON.stringify({ selo_presenca: 'prata' }),
    },
    [204],
  );
  const selected = await request(
    `${apiUrl}/plantoes/${openDemandId}/selecionar/${professionalId}`,
    { method: 'POST', headers: authHeaders },
  );
  if (
    selected.body.data.status !== 'agendado' ||
    selected.body.data.taxaSelo !== 'prata' ||
    selected.body.data.taxaPercentual !== 0.15 ||
    selected.body.data.taxaPolitica !== 'selo_versionada'
  ) {
    throw new Error('Selecao nao aplicou o snapshot versionado do selo.');
  }
  results.push('plantao_interesse_selecao_atomicos');

  const expiringDemand = await request(
    `${apiUrl}/plantoes`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        pacienteId: patientId,
        tipoSolicitacao: 'demanda_aberta',
        modoEscala: 'livre',
        inicio: '2026-07-19T09:00:00.000-03:00',
        fim: '2026-07-19T17:00:00.000-03:00',
        valorBruto: 210,
      }),
    },
    [201],
  );
  const expiringDemandId = expiringDemand.body.data.id;
  extraShiftIds.push(expiringDemandId);
  await request(
    `${apiUrl}/plantoes/${expiringDemandId}/manifestar-interesse`,
    {
      method: 'POST',
      headers: professionalHeaders,
      body: JSON.stringify({ mensagem: 'Interesse para validar a expiracao.' }),
    },
    [201],
  );
  await request(
    `${supabaseUrl}/rest/v1/rpc/expirar_plantoes_abertos`,
    {
      method: 'POST',
      headers: familySupabaseHeaders,
      body: JSON.stringify({
        p_agora: '2026-07-20T00:00:00.000Z',
        p_plantao_id: expiringDemandId,
      }),
    },
    [401, 403],
  );
  const firstExpiration = await request(`${supabaseUrl}/rest/v1/rpc/expirar_plantoes_abertos`, {
    method: 'POST',
    headers: serviceHeaders,
    body: JSON.stringify({
      p_agora: '2026-07-20T00:00:00.000Z',
      p_plantao_id: expiringDemandId,
    }),
  });
  const duplicateExpiration = await request(`${supabaseUrl}/rest/v1/rpc/expirar_plantoes_abertos`, {
    method: 'POST',
    headers: serviceHeaders,
    body: JSON.stringify({
      p_agora: '2026-07-20T00:00:00.000Z',
      p_plantao_id: expiringDemandId,
    }),
  });
  const expiredDemand = await request(`${apiUrl}/plantoes/${expiringDemandId}`, {
    headers: authHeaders,
  });
  const expiredInterests = await request(`${apiUrl}/plantoes/${expiringDemandId}/interessados`, {
    headers: authHeaders,
  });
  const expirationNotifications = await request(
    `${supabaseUrl}/rest/v1/notificacoes?plantao_id=eq.${expiringDemandId}&tipo=eq.plantao_expirado&select=usuario_id`,
    { headers: serviceHeaders },
  );
  if (
    firstExpiration.body !== 1 ||
    duplicateExpiration.body !== 0 ||
    expiredDemand.body.data.status !== 'expirado' ||
    expiredInterests.body.data[0]?.status !== 'cancelado' ||
    expirationNotifications.body.length !== 2
  ) {
    throw new Error('Expiracao de demanda nao encerrou estados e avisos de forma idempotente.');
  }
  await request(
    `${apiUrl}/plantoes/${expiringDemandId}/manifestar-interesse`,
    {
      method: 'POST',
      headers: professionalHeaders,
      body: JSON.stringify({ mensagem: 'Tentativa tardia.' }),
    },
    [409],
  );
  results.push('plantao_expiracao_idempotente');

  const exceptionalPhotoPath = await uploadPresencePhoto(openDemandId, 'checkin');
  const exceptionalRequest = await request(
    `${apiUrl}/plantoes/${openDemandId}/checkin-excepcional`,
    {
      method: 'POST',
      headers: professionalHeaders,
      body: JSON.stringify({
        fotoPath: exceptionalPhotoPath,
        latitude: -19.9191,
        longitude: -43.9386,
        precisaoMetros: 5,
        dispositivoInfo: { plataforma: 'smoke-local' },
        motivo: 'A janela do plantao sintetico ja foi encerrada.',
      }),
    },
    [201],
  );
  const refusedExceptionalRequest = await request(
    `${apiUrl}/solicitacoes-presenca/${exceptionalRequest.body.data.id}/recusar`,
    { method: 'POST', headers: authHeaders },
  );
  if (refusedExceptionalRequest.body.data.status !== 'recusada') {
    throw new Error('Recusa atomica da presenca excepcional nao foi persistida.');
  }
  results.push('presenca_excepcional_recusada_atomica');

  const timedPhotoPath = await uploadPresencePhoto(openDemandId, 'checkin');
  const timedRequest = await request(
    `${apiUrl}/plantoes/${openDemandId}/checkin-excepcional`,
    {
      method: 'POST',
      headers: professionalHeaders,
      body: JSON.stringify({
        fotoPath: timedPhotoPath,
        latitude: -19.9191,
        longitude: -43.9386,
        precisaoMetros: 5,
        dispositivoInfo: { plataforma: 'smoke-local' },
        motivo: 'Validacao automatizada do lembrete e do prazo de resposta familiar.',
      }),
    },
    [201],
  );
  const timedRequestData = timedRequest.body.data;
  await request(
    `${supabaseUrl}/rest/v1/rpc/processar_prazos_solicitacoes_presenca`,
    {
      method: 'POST',
      headers: familySupabaseHeaders,
      body: JSON.stringify({
        p_agora: timedRequestData.lembreteEm,
        p_solicitacao_id: timedRequestData.id,
      }),
    },
    [401, 403],
  );
  const firstReminder = await request(
    `${supabaseUrl}/rest/v1/rpc/processar_prazos_solicitacoes_presenca`,
    {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify({
        p_agora: timedRequestData.lembreteEm,
        p_solicitacao_id: timedRequestData.id,
      }),
    },
  );
  const duplicateReminder = await request(
    `${supabaseUrl}/rest/v1/rpc/processar_prazos_solicitacoes_presenca`,
    {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify({
        p_agora: timedRequestData.lembreteEm,
        p_solicitacao_id: timedRequestData.id,
      }),
    },
  );
  const firstPresenceExpiration = await request(
    `${supabaseUrl}/rest/v1/rpc/processar_prazos_solicitacoes_presenca`,
    {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify({
        p_agora: timedRequestData.expiraEm,
        p_solicitacao_id: timedRequestData.id,
      }),
    },
  );
  const duplicatePresenceExpiration = await request(
    `${supabaseUrl}/rest/v1/rpc/processar_prazos_solicitacoes_presenca`,
    {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify({
        p_agora: timedRequestData.expiraEm,
        p_solicitacao_id: timedRequestData.id,
      }),
    },
  );
  const presenceDeadlineNotifications = await request(
    `${supabaseUrl}/rest/v1/notificacoes?plantao_id=eq.${openDemandId}&tipo=in.(presenca_excepcional_lembrete,presenca_excepcional_expirada)&select=tipo,payload`,
    { headers: serviceHeaders },
  );
  const timedRequests = await request(`${apiUrl}/plantoes/${openDemandId}/solicitacoes-presenca`, {
    headers: authHeaders,
  });
  const timedRequestAfterExpiration = timedRequests.body.data.find(
    (item) => item.id === timedRequestData.id,
  );
  if (
    firstReminder.body[0]?.lembretes !== 1 ||
    firstReminder.body[0]?.expiradas !== 0 ||
    duplicateReminder.body[0]?.lembretes !== 0 ||
    firstPresenceExpiration.body[0]?.expiradas !== 1 ||
    duplicatePresenceExpiration.body[0]?.expiradas !== 0 ||
    timedRequestAfterExpiration?.status !== 'expirada' ||
    presenceDeadlineNotifications.body.length !== 2
  ) {
    throw new Error('Prazo da presenca excepcional nao foi processado de forma idempotente.');
  }

  const latePhotoPath = await uploadPresencePhoto(openDemandId, 'checkin');
  const lateRequest = await request(
    `${apiUrl}/plantoes/${openDemandId}/checkin-excepcional`,
    {
      method: 'POST',
      headers: professionalHeaders,
      body: JSON.stringify({
        fotoPath: latePhotoPath,
        latitude: -19.9191,
        longitude: -43.9386,
        precisaoMetros: 5,
        dispositivoInfo: { plataforma: 'smoke-local' },
        motivo: 'Validacao de que o relogio do banco bloqueia uma resposta tardia.',
      }),
    },
    [201],
  );
  const oldRequestedAt = new Date(Date.now() - 32 * 60_000);
  const oldReminderAt = new Date(oldRequestedAt.getTime() + 15 * 60_000);
  const oldExpiresAt = new Date(oldRequestedAt.getTime() + 30 * 60_000);
  await request(
    `${supabaseUrl}/rest/v1/solicitacoes_checkin_excepcional?id=eq.${lateRequest.body.data.id}`,
    {
      method: 'PATCH',
      headers: serviceHeaders,
      body: JSON.stringify({
        solicitado_em: oldRequestedAt.toISOString(),
        lembrete_em: oldReminderAt.toISOString(),
        expira_em: oldExpiresAt.toISOString(),
      }),
    },
    [204],
  );
  await request(
    `${apiUrl}/solicitacoes-presenca/${lateRequest.body.data.id}/aprovar`,
    { method: 'POST', headers: authHeaders },
    [409],
  );
  await request(`${supabaseUrl}/rest/v1/rpc/processar_prazos_solicitacoes_presenca`, {
    method: 'POST',
    headers: serviceHeaders,
    body: JSON.stringify({
      p_agora: new Date().toISOString(),
      p_solicitacao_id: lateRequest.body.data.id,
    }),
  });
  results.push('presenca_excepcional_prazo_idempotente');

  const negotiationShift = await request(
    `${apiUrl}/plantoes`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        pacienteId: patientId,
        profissionalId: professionalId,
        tipoSolicitacao: 'convite_direto',
        modoEscala: 'livre',
        inicio: '2026-07-22T09:00:00.000-03:00',
        fim: '2026-07-22T17:00:00.000-03:00',
        valorBruto: 200,
      }),
    },
    [201],
  );
  const negotiationShiftId = negotiationShift.body.data.id;
  extraShiftIds.push(negotiationShiftId);
  const negotiation = await request(
    `${apiUrl}/plantoes/${negotiationShiftId}/negociar`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ valorProposto: 180, observacoes: 'Proposta de integracao.' }),
    },
    [201],
  );
  const negotiated = await request(
    `${apiUrl}/plantoes/${negotiationShiftId}/negociacoes/${negotiation.body.data.id}/aceitar`,
    { method: 'POST', headers: professionalHeaders },
  );
  if (negotiated.body.data.status !== 'agendado' || negotiated.body.data.valorBruto !== 180) {
    throw new Error('Aceite da negociacao nao consolidou valor e agenda.');
  }
  await request(`${apiUrl}/plantoes/${negotiationShiftId}/cancelar`, {
    method: 'PATCH',
    headers: authHeaders,
  });
  results.push('plantao_negociacao_atomica');

  const rescheduleBase = Date.now() + 10 * 24 * 60 * 60 * 1000;
  const originalStart = new Date(rescheduleBase);
  const originalEnd = new Date(rescheduleBase + 8 * 60 * 60 * 1000);
  const conflictStart = new Date(rescheduleBase + 2 * 24 * 60 * 60 * 1000);
  const conflictEnd = new Date(conflictStart.getTime() + 8 * 60 * 60 * 1000);
  const acceptedStart = new Date(rescheduleBase + 4 * 24 * 60 * 60 * 1000);
  const acceptedEnd = new Date(acceptedStart.getTime() + 8 * 60 * 60 * 1000);
  const rescheduleShift = await request(
    `${apiUrl}/plantoes`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        pacienteId: patientId,
        profissionalId: professionalId,
        tipoSolicitacao: 'convite_direto',
        modoEscala: 'livre',
        inicio: originalStart.toISOString(),
        fim: originalEnd.toISOString(),
        valorBruto: 240,
      }),
    },
    [201],
  );
  const rescheduleShiftId = rescheduleShift.body.data.id;
  extraShiftIds.push(rescheduleShiftId);
  await request(`${apiUrl}/plantoes/${rescheduleShiftId}/aceitar`, {
    method: 'POST',
    headers: professionalHeaders,
  });
  const conflictShift = await request(
    `${apiUrl}/plantoes`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        pacienteId: patientId,
        profissionalId: professionalId,
        tipoSolicitacao: 'convite_direto',
        modoEscala: 'livre',
        inicio: conflictStart.toISOString(),
        fim: conflictEnd.toISOString(),
        valorBruto: 260,
      }),
    },
    [201],
  );
  const conflictShiftId = conflictShift.body.data.id;
  extraShiftIds.push(conflictShiftId);
  await request(`${apiUrl}/plantoes/${conflictShiftId}/aceitar`, {
    method: 'POST',
    headers: professionalHeaders,
  });

  const conflictingRequest = await request(
    `${apiUrl}/plantoes/${rescheduleShiftId}/reagendamentos`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        inicioProposto: conflictStart.toISOString(),
        fimProposto: conflictEnd.toISOString(),
      }),
    },
    [201],
  );
  await request(
    `${supabaseUrl}/rest/v1/solicitacoes_reagendamento_plantao`,
    {
      method: 'POST',
      headers: familySupabaseHeaders,
      body: JSON.stringify({
        plantao_id: rescheduleShiftId,
        solicitado_por: userId,
        inicio_proposto: acceptedStart.toISOString(),
        fim_proposto: acceptedEnd.toISOString(),
      }),
    },
    [401, 403],
  );
  await request(
    `${apiUrl}/plantoes/${rescheduleShiftId}/reagendamentos/${conflictingRequest.body.data.id}/aceitar`,
    { method: 'POST', headers: authHeaders },
    [403],
  );
  const conflictedAcceptance = await request(
    `${apiUrl}/plantoes/${rescheduleShiftId}/reagendamentos/${conflictingRequest.body.data.id}/aceitar`,
    { method: 'POST', headers: professionalHeaders },
    [409],
  );
  if (conflictedAcceptance.body.error?.code !== 'PROFISSIONAL_CONFLITO_AGENDA') {
    throw new Error('Aceite de reagendamento nao preservou o bloqueio de conflito de agenda.');
  }
  const unchangedShift = await request(`${apiUrl}/plantoes/${rescheduleShiftId}`, {
    headers: authHeaders,
  });
  if (new Date(unchangedShift.body.data.inicio).getTime() !== originalStart.getTime()) {
    throw new Error('Conflito de reagendamento alterou o horario original.');
  }
  await request(
    `${apiUrl}/plantoes/${rescheduleShiftId}/reagendamentos/${conflictingRequest.body.data.id}/recusar`,
    { method: 'POST', headers: professionalHeaders },
  );

  const acceptedRequest = await request(
    `${apiUrl}/plantoes/${rescheduleShiftId}/reagendamentos`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        inicioProposto: acceptedStart.toISOString(),
        fimProposto: acceptedEnd.toISOString(),
      }),
    },
    [201],
  );
  const acceptedReschedule = await request(
    `${apiUrl}/plantoes/${rescheduleShiftId}/reagendamentos/${acceptedRequest.body.data.id}/aceitar`,
    { method: 'POST', headers: professionalHeaders },
  );
  await request(
    `${apiUrl}/plantoes/${rescheduleShiftId}/reagendamentos/${acceptedRequest.body.data.id}/aceitar`,
    { method: 'POST', headers: professionalHeaders },
    [409],
  );
  const rescheduleHistory = await request(
    `${apiUrl}/plantoes/${rescheduleShiftId}/reagendamentos`,
    { headers: professionalHeaders },
  );
  if (
    new Date(acceptedReschedule.body.data.inicio).getTime() !== acceptedStart.getTime() ||
    acceptedReschedule.body.data.valorBruto !== 240 ||
    acceptedReschedule.body.data.duracaoHoras !== 8 ||
    rescheduleHistory.body.data.filter((item) => item.status === 'aceita').length !== 1 ||
    rescheduleHistory.body.data.filter((item) => item.status === 'recusada').length !== 1
  ) {
    throw new Error('Historico ou consolidacao do reagendamento ficou divergente.');
  }
  results.push('plantao_reagendamento_consentido_rls_conflito');

  const recurrenceBaseStart = new Date(Date.now() + 40 * 24 * 60 * 60 * 1000);
  const recurrenceBaseEnd = new Date(recurrenceBaseStart.getTime() + 8 * 60 * 60 * 1000);
  const weeklyConflictStart = new Date(recurrenceBaseStart.getTime() + 7 * 24 * 60 * 60 * 1000);
  const weeklyConflictEnd = new Date(weeklyConflictStart.getTime() + 8 * 60 * 60 * 1000);
  const recurrenceBase = await request(
    `${apiUrl}/plantoes`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        pacienteId: patientId,
        profissionalId: professionalId,
        tipoSolicitacao: 'convite_direto',
        modoEscala: 'livre',
        inicio: recurrenceBaseStart.toISOString(),
        fim: recurrenceBaseEnd.toISOString(),
        valorBruto: 280,
      }),
    },
    [201],
  );
  const recurrenceBaseId = recurrenceBase.body.data.id;
  extraShiftIds.push(recurrenceBaseId);
  await request(`${apiUrl}/plantoes/${recurrenceBaseId}/aceitar`, {
    method: 'POST',
    headers: professionalHeaders,
  });
  const weeklyConflict = await request(
    `${apiUrl}/plantoes`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        pacienteId: patientId,
        profissionalId: professionalId,
        tipoSolicitacao: 'convite_direto',
        modoEscala: 'livre',
        inicio: weeklyConflictStart.toISOString(),
        fim: weeklyConflictEnd.toISOString(),
        valorBruto: 100,
      }),
    },
    [201],
  );
  const weeklyConflictId = weeklyConflict.body.data.id;
  extraShiftIds.push(weeklyConflictId);
  await request(`${apiUrl}/plantoes/${weeklyConflictId}/aceitar`, {
    method: 'POST',
    headers: professionalHeaders,
  });

  const conflictingSeries = await request(
    `${apiUrl}/plantoes/${recurrenceBaseId}/recorrencia`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ intervaloDias: 7, totalOcorrencias: 3 }),
    },
    [201],
  );
  await request(
    `${supabaseUrl}/rest/v1/series_plantoes`,
    {
      method: 'POST',
      headers: familySupabaseHeaders,
      body: JSON.stringify({
        plantao_base_id: recurrenceBaseId,
        familia_id: userId,
        profissional_id: professionalId,
        intervalo_dias: 14,
        total_ocorrencias: 3,
        solicitado_por: userId,
      }),
    },
    [401, 403],
  );
  await request(
    `${apiUrl}/plantoes/${recurrenceBaseId}/recorrencia/${conflictingSeries.body.data.id}/aceitar`,
    { method: 'POST', headers: authHeaders },
    [403],
  );
  const conflictSeriesAcceptance = await request(
    `${apiUrl}/plantoes/${recurrenceBaseId}/recorrencia/${conflictingSeries.body.data.id}/aceitar`,
    { method: 'POST', headers: professionalHeaders },
    [409],
  );
  const pendingSeries = await request(`${apiUrl}/plantoes/${recurrenceBaseId}/recorrencia`, {
    headers: professionalHeaders,
  });
  if (
    conflictSeriesAcceptance.body.error?.code !== 'PROFISSIONAL_CONFLITO_AGENDA' ||
    pendingSeries.body.data.status !== 'pendente' ||
    pendingSeries.body.data.ocorrencias.length !== 1
  ) {
    throw new Error('Conflito da serie nao preservou a atomicidade das ocorrencias.');
  }
  await request(
    `${apiUrl}/plantoes/${recurrenceBaseId}/recorrencia/${conflictingSeries.body.data.id}/recusar`,
    { method: 'POST', headers: professionalHeaders },
  );

  const validSeries = await request(
    `${apiUrl}/plantoes/${recurrenceBaseId}/recorrencia`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ intervaloDias: 14, totalOcorrencias: 3 }),
    },
    [201],
  );
  const activeSeries = await request(
    `${apiUrl}/plantoes/${recurrenceBaseId}/recorrencia/${validSeries.body.data.id}/aceitar`,
    { method: 'POST', headers: professionalHeaders },
  );
  await request(
    `${apiUrl}/plantoes/${recurrenceBaseId}/recorrencia/${validSeries.body.data.id}/aceitar`,
    { method: 'POST', headers: professionalHeaders },
    [409],
  );
  const occurrenceStarts = activeSeries.body.data.ocorrencias.map((item) =>
    new Date(item.inicio).getTime(),
  );
  const generatedOccurrence = await request(
    `${apiUrl}/plantoes/${activeSeries.body.data.ocorrencias[1].plantaoId}`,
    { headers: authHeaders },
  );
  if (
    activeSeries.body.data.status !== 'ativa' ||
    activeSeries.body.data.ocorrencias.length !== 3 ||
    occurrenceStarts[1] - occurrenceStarts[0] !== 14 * 24 * 60 * 60 * 1000 ||
    occurrenceStarts[2] - occurrenceStarts[1] !== 14 * 24 * 60 * 60 * 1000 ||
    generatedOccurrence.body.data.valorBruto !== 280 ||
    generatedOccurrence.body.data.duracaoHoras !== 8 ||
    generatedOccurrence.body.data.numeroOcorrencia !== 2
  ) {
    throw new Error('Serie valida nao preservou quantidade, intervalo, valores ou duracao.');
  }
  results.push('plantao_recorrente_atomico_rls_conflito');

  const conflictSearch = await request(
    `${apiUrl}/profissionais/buscar?pacienteId=${patientId}&distanciaMaxKm=50&disponibilidadeEm=2026-07-20T13%3A00%3A00.000Z&disponibilidadeAte=2026-07-20T14%3A00%3A00.000Z&apenasDisponiveis=false`,
    { headers: authHeaders },
  );
  const conflicted = conflictSearch.body.data.find(
    (item) => item.profissional.usuarioId === professionalId,
  );
  if (
    conflicted?.disponivel !== false ||
    conflicted?.motivoIndisponibilidade !== 'conflito_agenda'
  ) {
    throw new Error('Conflito de agenda nao foi sinalizado na busca.');
  }
  results.push('conflito_agenda_busca');

  const templateFieldId = '04c73f42-3600-4a66-8854-5514c49ece0c';
  const initialTemplate = await request(`${apiUrl}/pacientes/${patientId}/template-prontuario`, {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({
      nome: 'Rotina domiciliar original',
      orientacoesProfissional: 'Priorizar hidratacao e mobilizacao segura.',
      atividadesSugeridas: ['Oferecer agua', 'Caminhar com apoio'],
      camposAdicionais: [{ id: templateFieldId, rotulo: 'Aceitacao alimentar', obrigatorio: true }],
    }),
  });
  await request(
    `${apiUrl}/pacientes/${patientId}/template-prontuario`,
    { headers: professionalHeaders },
    [403],
  );
  const hiddenTemplate = await request(`${apiUrl}/pacientes/${patientId}/template-prontuario`, {
    headers: destinationHeaders,
  });
  if (initialTemplate.body.data.camposAdicionais[0]?.id !== templateFieldId) {
    throw new Error('Template familiar nao persistiu o campo adicional.');
  }
  if (hiddenTemplate.body.data !== null) {
    throw new Error('Outra familia conseguiu ler o template do paciente.');
  }

  const presenceStart = new Date(Date.now() + 60_000);
  const presenceEnd = new Date(Date.now() + 10 * 60_000);
  const presenceShift = await request(
    `${apiUrl}/plantoes`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        pacienteId: patientId,
        profissionalId: professionalId,
        tipoSolicitacao: 'convite_direto',
        modoEscala: 'livre',
        inicio: presenceStart.toISOString(),
        fim: presenceEnd.toISOString(),
        valorBruto: 50,
      }),
    },
    [201],
  );
  const presenceShiftId = presenceShift.body.data.id;
  extraShiftIds.push(presenceShiftId);
  await request(`${apiUrl}/plantoes/${presenceShiftId}/aceitar`, {
    method: 'POST',
    headers: professionalHeaders,
  });

  const checkinPhotoPath = await uploadPresencePhoto(presenceShiftId, 'checkin');
  const checkin = await request(
    `${apiUrl}/plantoes/${presenceShiftId}/checkin`,
    {
      method: 'POST',
      headers: professionalHeaders,
      body: JSON.stringify({
        fotoPath: checkinPhotoPath,
        latitude: -19.9191,
        longitude: -43.9386,
        precisaoMetros: 5,
        dispositivoInfo: { plataforma: 'smoke-local' },
      }),
    },
    [201],
  );
  if (checkin.body.data.tipo !== 'checkin') {
    throw new Error('Check-in autenticado nao retornou o evento esperado.');
  }

  const incompletePresenceRecord = await request(
    `${apiUrl}/plantoes/${presenceShiftId}/prontuario`,
    {
      method: 'PUT',
      headers: professionalHeaders,
      body: JSON.stringify({
        descricaoCuidado: 'Cuidado sintetico concluido com seguranca e registro integral.',
        intercorrencias: '',
        tarefasExecutadas: true,
        tipo: 'tipo1',
        dados: {
          estadoGeral: 'Paciente estavel, comunicativo e sem queixas importantes.',
          nivelConsciencia: 'Alerta',
          humor: 'Tranquilo',
          segurancaAmbiente: [],
          riscoQueda: 'Baixo',
          avds: [],
          atividadesRealizadas: 'Hidratacao e mobilizacao assistida.',
          confirmacaoTecnica: true,
        },
      }),
    },
  );
  if (incompletePresenceRecord.body.data.completo) {
    throw new Error('Campo obrigatorio do template nao bloqueou a completude.');
  }
  const earlyCheckoutPhotoPath = await uploadPresencePhoto(presenceShiftId, 'checkout');
  await request(
    `${apiUrl}/plantoes/${presenceShiftId}/checkout`,
    {
      method: 'POST',
      headers: professionalHeaders,
      body: JSON.stringify({
        fotoPath: earlyCheckoutPhotoPath,
        latitude: -19.9191,
        longitude: -43.9386,
        precisaoMetros: 5,
        dispositivoInfo: { plataforma: 'smoke-local' },
        assinaturaPin: '4821',
      }),
    },
    [409],
  );
  await request(`${apiUrl}/pacientes/${patientId}/template-prontuario`, {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({
      nome: 'Rotina alterada depois do check-in',
      orientacoesProfissional: 'Esta alteracao vale apenas para proximos plantoes.',
      atividadesSugeridas: [],
      camposAdicionais: [],
    }),
  });
  const presenceRecord = await request(`${apiUrl}/plantoes/${presenceShiftId}/prontuario`, {
    method: 'PUT',
    headers: professionalHeaders,
    body: JSON.stringify({
      descricaoCuidado: 'Cuidado sintetico concluido com seguranca e registro integral.',
      intercorrencias: '',
      tarefasExecutadas: true,
      tipo: 'tipo1',
      dados: {
        estadoGeral: 'Paciente estavel, comunicativo e sem queixas importantes.',
        nivelConsciencia: 'Alerta',
        humor: 'Tranquilo',
        segurancaAmbiente: [],
        riscoQueda: 'Baixo',
        avds: [],
        atividadesRealizadas: 'Hidratacao e mobilizacao assistida.',
        confirmacaoTecnica: true,
      },
      respostasTemplate: { [templateFieldId]: 'Aceitou toda a refeicao oferecida.' },
    }),
  });
  if (
    !presenceRecord.body.data.completo ||
    presenceRecord.body.data.template?.nome !== 'Rotina domiciliar original'
  ) {
    throw new Error('Prontuario do fluxo de presenca nao ficou completo.');
  }
  results.push('prontuario_template_snapshot_obrigatorio_rls');
  const presenceRecordId = presenceRecord.body.data.id;
  const attachmentInput = {
    categoria: 'foto_clinica',
    nomeOriginal: 'pele-smoke.jpg',
    mimeType: 'image/jpeg',
    tamanhoBytes: 4,
    descricao: 'Registro clinico sintetico antes do curativo.',
  };
  const attachmentTicket = await request(
    `${apiUrl}/prontuarios/${presenceRecordId}/anexos/upload-url`,
    {
      method: 'POST',
      headers: professionalHeaders,
      body: JSON.stringify(attachmentInput),
    },
  );
  const attachmentUpload = attachmentTicket.body.data;
  if (!attachmentUpload.path.startsWith(`${professionalId}/${presenceRecordId}/`)) {
    throw new Error('Ticket do anexo saiu da pasta privada do profissional e prontuario.');
  }
  await request(
    `${supabaseUrl}/storage/v1/object/upload/sign/${attachmentUpload.bucket}/${attachmentUpload.path}?token=${encodeURIComponent(attachmentUpload.token)}`,
    {
      method: 'PUT',
      headers: {
        apikey: anonKey,
        authorization: `Bearer ${professionalAccessToken}`,
        'content-type': attachmentInput.mimeType,
        'x-upsert': 'false',
      },
      body: new Uint8Array([255, 216, 255, 217]),
    },
    [200],
  );
  mediaObjects.push({ bucket: attachmentUpload.bucket, path: attachmentUpload.path });
  const attachment = await request(
    `${apiUrl}/prontuarios/${presenceRecordId}/anexos/confirmar`,
    {
      method: 'POST',
      headers: professionalHeaders,
      body: JSON.stringify({ ...attachmentInput, path: attachmentUpload.path }),
    },
    [201],
  );
  const attachmentId = attachment.body.data.id;
  const familyAttachments = await request(`${apiUrl}/prontuarios/${presenceRecordId}/anexos`, {
    headers: authHeaders,
  });
  if (
    familyAttachments.body.data[0]?.id !== attachmentId ||
    !familyAttachments.body.data[0]?.urlAssinada?.includes(
      '/storage/v1/object/sign/documentos-paciente/',
    )
  ) {
    throw new Error('Familia nao recebeu o anexo por URL privada assinada.');
  }
  const familyCannotDeleteAttachment = await request(
    `${apiUrl}/prontuarios/${presenceRecordId}/anexos/${attachmentId}`,
    { method: 'DELETE', headers: authHeaders },
    [403],
  );
  if (familyCannotDeleteAttachment.body.error?.code !== 'ACESSO_NEGADO') {
    throw new Error('Familia conseguiu alterar anexo clinico do profissional.');
  }

  const checkoutPhotoPath = await uploadPresencePhoto(presenceShiftId, 'checkout');
  const checkout = await request(
    `${apiUrl}/plantoes/${presenceShiftId}/checkout`,
    {
      method: 'POST',
      headers: professionalHeaders,
      body: JSON.stringify({
        fotoPath: checkoutPhotoPath,
        latitude: -19.9191,
        longitude: -43.9386,
        precisaoMetros: 5,
        dispositivoInfo: { plataforma: 'smoke-local' },
        assinaturaPin: '4821',
      }),
    },
    [201],
  );
  const presenceEvents = await request(`${apiUrl}/plantoes/${presenceShiftId}/eventos-presenca`, {
    headers: authHeaders,
  });
  const eventTypes = presenceEvents.body.data.map((item) => item.tipo);
  if (
    checkout.body.data.tipo !== 'checkout' ||
    !eventTypes.includes('checkin') ||
    !eventTypes.includes('checkout')
  ) {
    throw new Error('Eventos auditaveis de check-in/check-out ficaram incompletos.');
  }
  const finalizedAttachmentRemoval = await request(
    `${apiUrl}/prontuarios/${presenceRecordId}/anexos/${attachmentId}`,
    { method: 'DELETE', headers: professionalHeaders },
    [409],
  );
  if (finalizedAttachmentRemoval.body.error?.code !== 'PRONTUARIO_INDISPONIVEL') {
    throw new Error('Anexo finalizado nao ficou imutavel apos o check-out.');
  }
  results.push('anexos_prontuario_privados_rls');
  results.push('presenca_checkin_checkout_atomicos');

  await request(`${supabaseUrl}/rest/v1/rpc/registrar_customer_familia_asaas`, {
    method: 'POST',
    headers: serviceHeaders,
    body: JSON.stringify({
      p_familia_id: userId,
      p_customer_id: `customer-${suffix}`,
    }),
  });
  const payment = await request(`${supabaseUrl}/rest/v1/rpc/iniciar_cobranca_asaas`, {
    method: 'POST',
    headers: serviceHeaders,
    body: JSON.stringify({
      p_familia_id: userId,
      p_plantao_id: shiftId,
      p_metodo: 'PIX',
    }),
  });
  const paymentId = payment.body[0].id;
  const completedPaymentCommand = await request(
    `${supabaseUrl}/rest/v1/rpc/concluir_cobranca_asaas`,
    {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify({
        p_familia_id: userId,
        p_pagamento_id: paymentId,
        p_cobranca_id: `charge-${suffix}`,
        p_invoice_url: 'https://sandbox.asaas.com/i/smoke',
        p_boleto_url: null,
        p_pix_qr_code: 'base64-smoke',
        p_pix_copia_cola: 'pix-smoke',
      }),
    },
  );
  if (completedPaymentCommand.body[0].integracao_status !== 'pronto') {
    throw new Error('Comando minimo nao concluiu a cobranca sintetica.');
  }
  const familyPayment = await request(`${apiUrl}/pagamentos/${paymentId}`, {
    headers: authHeaders,
  });
  const professionalPayment = await request(`${apiUrl}/pagamentos/plantao/${shiftId}`, {
    headers: professionalHeaders,
  });
  const protectedPaymentRate = await request(
    `${supabaseUrl}/rest/v1/pagamentos?id=eq.${paymentId}`,
    {
      method: 'PATCH',
      headers: { ...serviceHeaders, Prefer: 'return=representation' },
      body: JSON.stringify({
        taxa_plataforma: 1,
        taxa_percentual: 0.01,
        taxa_selo: 'sem_selo',
      }),
    },
  );
  if (
    familyPayment.body.data.id !== paymentId ||
    professionalPayment.body.data?.id !== paymentId ||
    familyPayment.body.data.taxaSelo !== 'sem_selo' ||
    familyPayment.body.data.taxaPercentual !== 0.15 ||
    protectedPaymentRate.body[0]?.taxa_selo !== 'sem_selo' ||
    Number(protectedPaymentRate.body[0]?.taxa_percentual) !== 0.15 ||
    Number(protectedPaymentRate.body[0]?.taxa_plataforma) !== 30
  ) {
    throw new Error('Participantes nao consultaram o mesmo pagamento sob RLS.');
  }
  results.push('taxa_selo_versionada_snapshot');
  results.push('pagamento_consulta_rls');

  await request(
    `${supabaseUrl}/rest/v1/plantoes?id=eq.${shiftId}`,
    {
      method: 'PATCH',
      headers: serviceHeaders,
      body: JSON.stringify({ status: 'em_andamento' }),
    },
    [204],
  );
  await request(
    `${supabaseUrl}/rest/v1/prontuarios_minimos`,
    {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify({
        plantao_id: shiftId,
        paciente_id: patientId,
        profissional_id: professionalId,
        status: 'rascunho',
      }),
    },
    [201],
  );
  const updatedRecord = await request(`${apiUrl}/plantoes/${shiftId}/prontuario`, {
    method: 'PUT',
    headers: professionalHeaders,
    body: JSON.stringify({
      descricaoCuidado: 'Cuidado realizado com seguranca durante todo o plantao.',
      intercorrencias: '',
      tarefasExecutadas: true,
      tipo: 'tipo1',
      dados: {
        estadoGeral: 'Paciente estavel, comunicativo e sem queixas importantes.',
        nivelConsciencia: 'Alerta',
        humor: 'Tranquilo',
        segurancaAmbiente: [],
        riscoQueda: 'Baixo',
        avds: [],
        atividadesRealizadas: 'Caminhada assistida e hidratacao.',
        confirmacaoTecnica: true,
      },
    }),
  });
  const familyRecordHistory = await request(`${apiUrl}/pacientes/${patientId}/prontuarios`, {
    headers: authHeaders,
  });
  if (
    !updatedRecord.body.data.completo ||
    !familyRecordHistory.body.data.some((item) => item.plantaoId === shiftId)
  ) {
    throw new Error('Prontuario autenticado nao persistiu ou nao apareceu no historico familiar.');
  }
  results.push('prontuario_completo_rls');
  const confirmedPayment = await request(
    `${supabaseUrl}/rest/v1/pagamentos?id=eq.${paymentId}`,
    {
      method: 'PATCH',
      headers: { ...serviceHeaders, Prefer: 'return=representation' },
      body: JSON.stringify({ status: 'CONFIRMED', pago_em: '2026-07-20T20:05:00.000Z' }),
    },
    [200],
  );
  if (confirmedPayment.body[0].confirmacao_checkin_status !== 'confirmado') {
    throw new Error('Confirmacao de pagamento apos check-in nao foi sincronizada.');
  }
  await request(
    `${supabaseUrl}/rest/v1/plantoes?id=eq.${shiftId}`,
    {
      method: 'PATCH',
      headers: serviceHeaders,
      body: JSON.stringify({ status: 'finalizado' }),
    },
    [204],
  );
  results.push('pagamento_confirmado_checkin');

  const familyFinance = await request(`${apiUrl}/financeiro/familia/resumo?mes=2026-07`, {
    headers: authHeaders,
  });
  if (familyFinance.body.data.totalPago !== 200 || familyFinance.body.data.quantidadePagos !== 1) {
    throw new Error('Resumo financeiro da familia divergente.');
  }
  const familyStatement = await request(`${apiUrl}/financeiro/familia/extrato?mes=2026-07`, {
    headers: authHeaders,
  });
  if (familyStatement.body.data[0]?.plantaoId !== shiftId) {
    throw new Error('Extrato financeiro da familia divergente.');
  }

  const professionalFinance = await request(
    `${apiUrl}/financeiro/profissional/resumo?mes=2026-07`,
    { headers: professionalHeaders },
  );
  if (
    professionalFinance.body.data.totalLiquido !== 170 ||
    professionalFinance.body.data.quantidadePagos !== 1
  ) {
    throw new Error('Resumo financeiro do profissional divergente.');
  }
  results.push('financeiro_familia_profissional');

  const rating = await request(
    `${apiUrl}/plantoes/${shiftId}/avaliar`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        nota: 4.8,
        comentarioPublico: 'Atendimento seguro e pontual.',
        comentarioPrivado: 'Validacao integrada local.',
      }),
    },
    [201],
  );
  const publicRatings = await request(`${apiUrl}/profissionais/${professionalId}/avaliacoes`, {
    headers: authHeaders,
  });
  if (!publicRatings.body.data.some((item) => item.id === rating.body.data.id)) {
    throw new Error('Avaliacao nao apareceu na listagem publica.');
  }
  const receivedRatings = await request(`${apiUrl}/avaliacoes/recebidas`, {
    headers: professionalHeaders,
  });
  if (!receivedRatings.body.data.some((item) => item.id === rating.body.data.id)) {
    throw new Error('Avaliacao nao apareceu para o profissional.');
  }
  const responseByFamily = await request(
    `${apiUrl}/avaliacoes/${rating.body.data.id}/responder`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ resposta: 'Tentativa indevida da familia.' }),
    },
    [409],
  );
  if (responseByFamily.body.error?.code !== 'AVALIACAO_RESPOSTA_INDISPONIVEL') {
    throw new Error('A autoria da resposta publica nao foi protegida.');
  }
  const professionalResponse = 'Agradeço a confiança da família.';
  const response = await request(
    `${apiUrl}/avaliacoes/${rating.body.data.id}/responder`,
    {
      method: 'POST',
      headers: professionalHeaders,
      body: JSON.stringify({ resposta: professionalResponse }),
    },
    [201],
  );
  if (!response.body.data.respondidaEm) {
    throw new Error('A resposta publica nao registrou a data de autoria.');
  }
  const duplicateResponse = await request(
    `${apiUrl}/avaliacoes/${rating.body.data.id}/responder`,
    {
      method: 'POST',
      headers: professionalHeaders,
      body: JSON.stringify({ resposta: 'Segunda resposta indevida.' }),
    },
    [409],
  );
  if (duplicateResponse.body.error?.code !== 'AVALIACAO_RESPOSTA_INDISPONIVEL') {
    throw new Error('A imutabilidade da resposta publica nao foi protegida.');
  }
  const publicRatingsAfterResponse = await request(
    `${apiUrl}/profissionais/${professionalId}/avaliacoes`,
    { headers: authHeaders },
  );
  const publicRatingAfterResponse = publicRatingsAfterResponse.body.data.find(
    (item) => item.id === rating.body.data.id,
  );
  if (
    publicRatingAfterResponse?.respostaProfissional !== professionalResponse ||
    'comentarioPrivado' in (publicRatingAfterResponse ?? {})
  ) {
    throw new Error('A resposta publica ou a privacidade do comentario divergiu.');
  }
  const receivedRatingsAfterResponse = await request(`${apiUrl}/avaliacoes/recebidas`, {
    headers: professionalHeaders,
  });
  const receivedRatingAfterResponse = receivedRatingsAfterResponse.body.data.find(
    (item) => item.id === rating.body.data.id,
  );
  if (
    receivedRatingAfterResponse?.respostaProfissional !== professionalResponse ||
    receivedRatingAfterResponse?.comentarioPrivado !== 'Validacao integrada local.'
  ) {
    throw new Error('A resposta nao foi refletida na avaliacao recebida.');
  }
  results.push('avaliacao_resposta_profissional_imutavel');
  const realtimeReputation = await request(`${apiUrl}/profissionais/${professionalId}/score`, {
    headers: authHeaders,
  });
  if (
    realtimeReputation.body.data.totalAvaliacoes !== 1 ||
    realtimeReputation.body.data.totalPlantoes < 1 ||
    realtimeReputation.body.data.mediaNotas !== 4.8 ||
    !realtimeReputation.body.data.atualizadoEm
  ) {
    throw new Error(
      `A reputacao nao foi recalculada imediatamente apos a avaliacao: ${JSON.stringify(realtimeReputation.body.data)}`,
    );
  }
  await request(
    `${supabaseUrl}/rest/v1/rpc/recalcular_reputacao_profissional`,
    {
      method: 'POST',
      headers: familySupabaseHeaders,
      body: JSON.stringify({ p_profissional_id: professionalId }),
    },
    [401, 403],
  );
  results.push('reputacao_tempo_real_protegida');
  const duplicateRating = await request(
    `${apiUrl}/plantoes/${shiftId}/avaliar`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ nota: 5, comentarioPublico: 'Duplicada.' }),
    },
    [409],
  );
  if (duplicateRating.body.error?.code !== 'AVALIACAO_JA_REALIZADA') {
    throw new Error('A duplicidade de avaliacao nao foi bloqueada.');
  }
  results.push('avaliacao_reputacao');

  const material = await request(
    `${apiUrl}/pacientes/${patientId}/materiais`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        nome: 'Gaze esteril integracao',
        categoria: 'gaze',
        quantidade: 12,
        unidade: 'pacote',
        precoUnitario: 8.5,
        dataCompra: '2026-07-27',
        validade: '2027-07-27',
        recompraIntervaloDias: 30,
        proximaRecompraEm: '2026-07-01',
        observacoes: 'Teste local',
      }),
    },
    [201],
  );
  const materialId = material.body.data.id;
  results.push('material_criado');

  const materials = await request(`${apiUrl}/pacientes/${patientId}/materiais`, {
    headers: authHeaders,
  });
  if (!materials.body.data.some((item) => item.id === materialId)) {
    throw new Error('Material nao apareceu na listagem.');
  }
  results.push('material_listado');

  const materialPhotoInput = { mimeType: 'image/jpeg', tamanhoBytes: 4 };
  const materialPhotoTicket = await request(`${apiUrl}/materiais/${materialId}/foto/upload-url`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify(materialPhotoInput),
  });
  const materialPhoto = materialPhotoTicket.body.data;
  if (!materialPhoto.path.startsWith(`${userId}/${materialId}/`)) {
    throw new Error('Ticket da foto do material saiu da pasta privada da familia.');
  }
  await request(
    `${supabaseUrl}/storage/v1/object/upload/sign/${materialPhoto.bucket}/${materialPhoto.path}?token=${encodeURIComponent(materialPhoto.token)}`,
    {
      method: 'PUT',
      headers: {
        apikey: anonKey,
        authorization: `Bearer ${accessToken}`,
        'content-type': materialPhotoInput.mimeType,
        'x-upsert': 'false',
      },
      body: new Uint8Array([255, 216, 255, 217]),
    },
    [200],
  );
  mediaObjects.push({ bucket: materialPhoto.bucket, path: materialPhoto.path });
  const materialWithPhoto = await request(`${apiUrl}/materiais/${materialId}/foto/confirmar`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ ...materialPhotoInput, path: materialPhoto.path }),
  });
  if (!materialWithPhoto.body.data.fotoUrl?.includes('/storage/v1/object/sign/fotos-materiais/')) {
    throw new Error('Foto do material nao retornou URL privada assinada.');
  }
  await request(
    `${supabaseUrl}/storage/v1/object/authenticated/${materialPhoto.bucket}/${materialPhoto.path}`,
    { headers: professionalSupabaseHeaders },
    [400, 401, 403, 404],
  );
  const materialWithoutPhoto = await request(`${apiUrl}/materiais/${materialId}/foto`, {
    method: 'DELETE',
    headers: authHeaders,
  });
  if (materialWithoutPhoto.body.data.fotoUrl !== null) {
    throw new Error('Referencia da foto do material nao foi removida.');
  }
  results.push('foto_material_privada_rls');

  const report = await request(`${apiUrl}/pacientes/${patientId}/materiais/relatorio?mes=2026-07`, {
    headers: authHeaders,
  });
  if (Number(report.body.data.total) !== 102) {
    throw new Error(`Total inesperado no relatorio: ${report.body.data.total}`);
  }
  results.push('relatorio_materiais');

  await request(`${apiUrl}/materiais/${materialId}`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ quantidade: 15 }),
  });
  results.push('material_atualizado');

  await request(
    `${supabaseUrl}/rest/v1/rpc/gerar_lembretes_recompra`,
    {
      method: 'POST',
      headers: familySupabaseHeaders,
      body: JSON.stringify({ p_data: '2026-07-27' }),
    },
    [401, 403],
  );
  const firstRestockReminder = await request(
    `${supabaseUrl}/rest/v1/rpc/gerar_lembretes_recompra`,
    {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify({ p_data: '2026-07-27' }),
    },
  );
  const duplicateRestockReminder = await request(
    `${supabaseUrl}/rest/v1/rpc/gerar_lembretes_recompra`,
    {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify({ p_data: '2026-07-27' }),
    },
  );
  const materialAfterReminder = await request(`${apiUrl}/pacientes/${patientId}/materiais`, {
    headers: authHeaders,
  });
  const restockNotifications = await request(
    `${supabaseUrl}/rest/v1/notificacoes?usuario_id=eq.${userId}&tipo=eq.lembrete_recompra&select=id,payload`,
    { headers: serviceHeaders },
  );
  if (
    firstRestockReminder.body !== 1 ||
    duplicateRestockReminder.body !== 0 ||
    materialAfterReminder.body.data.find((item) => item.id === materialId)?.proximaRecompraEm !==
      '2026-07-31' ||
    restockNotifications.body.length !== 1
  ) {
    throw new Error('Lembrete de recompra nao avancou a recorrencia de forma idempotente.');
  }
  results.push('lembrete_recompra_idempotente');

  const preferences = await request(`${apiUrl}/preferencias-notificacao`, {
    headers: authHeaders,
  });
  if (
    !preferences.body.data.push ||
    !preferences.body.data.email ||
    preferences.body.data.resumoDiarioEmail ||
    preferences.body.data.horarioResumo !== 8
  ) {
    throw new Error('Preferencias padrao inesperadas.');
  }
  const summaryNow = new Date();
  const summaryHour = Number(
    new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      hourCycle: 'h23',
      timeZone: 'America/Sao_Paulo',
    }).format(summaryNow),
  );
  const updatedPreferences = await request(`${apiUrl}/preferencias-notificacao`, {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({
      push: false,
      email: true,
      whatsapp: true,
      resumoDiarioEmail: true,
      horarioResumo: summaryHour,
      tiposSilenciados: ['avaliacao_recebida'],
    }),
  });
  if (
    updatedPreferences.body.data.push ||
    !updatedPreferences.body.data.whatsapp ||
    !updatedPreferences.body.data.resumoDiarioEmail ||
    updatedPreferences.body.data.horarioResumo !== summaryHour
  ) {
    throw new Error('Preferencias nao persistiram.');
  }
  results.push('preferencias_notificacao');

  const firstDailySummary = await request(
    `${supabaseUrl}/rest/v1/rpc/gerar_resumos_diarios_email`,
    {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify({ p_agora: summaryNow.toISOString() }),
    },
  );
  const duplicateDailySummary = await request(
    `${supabaseUrl}/rest/v1/rpc/gerar_resumos_diarios_email`,
    {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify({ p_agora: summaryNow.toISOString() }),
    },
  );
  const dailySummaryQueue = await request(
    `${supabaseUrl}/rest/v1/notificacoes_email?usuario_id=eq.${userId}&assunto=eq.Resumo%20diario%20Quero%20Cuidar&select=status,mensagem`,
    { headers: serviceHeaders },
  );
  if (
    firstDailySummary.body !== 1 ||
    duplicateDailySummary.body !== 0 ||
    dailySummaryQueue.body.length !== 1 ||
    dailySummaryQueue.body[0]?.status !== 'pendente'
  ) {
    throw new Error('Resumo diario nao foi enfileirado de forma idempotente.');
  }
  results.push('resumo_diario_email_idempotente');

  const contact = await request(
    `${apiUrl}/contatos-externos`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        nome: 'Contato Integracao',
        telefone: '+5531988887777',
        parentesco: 'Irma',
        receberCheckin: true,
        receberIntercorrencia: true,
      }),
    },
    [201],
  );
  const contactId = contact.body.data.id;
  const contacts = await request(`${apiUrl}/contatos-externos`, { headers: authHeaders });
  if (!contacts.body.data.some((item) => item.id === contactId)) {
    throw new Error('Contato nao apareceu na listagem.');
  }
  results.push('contato_externo');

  const invite = await request(
    `${apiUrl}/acessos-externos`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        pacienteId: patientId,
        nome: 'Medica Integracao',
        email: 'medica.integracao@example.test',
        especialidade: 'Geriatria',
        permissao: 'leitura_orientacoes',
        expiraEm: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      }),
    },
    [201],
  );
  const token = new URL(invite.body.data.link).searchParams.get('token');
  if (!token) throw new Error('Token do convite ausente.');

  const external = await request(`${apiUrl}/acesso-externo/abrir`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ token, senha: invite.body.data.senhaTemporaria }),
  });
  if (external.body.data.paciente.id !== patientId) {
    throw new Error('Acesso externo retornou paciente divergente.');
  }
  results.push('acesso_externo_publico');

  await request(
    `${apiUrl}/acessos-externos/${invite.body.data.id}/revogar`,
    { method: 'PATCH', headers: authHeaders },
    [204],
  );
  const denied = await request(
    `${apiUrl}/acesso-externo/abrir`,
    {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ token, senha: invite.body.data.senhaTemporaria }),
    },
    [401],
  );
  if (denied.body.error?.code !== 'ACESSO_EXTERNO_INVALIDO') {
    throw new Error('Revogacao nao foi respeitada.');
  }
  results.push('acesso_externo_revogado');

  const transferPatient = await request(
    `${apiUrl}/pacientes`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        nomeCompleto: 'Paciente Transferencia Integracao',
        cpf: transferPatientCpf,
        rg: `TR${suffix.slice(-8)}`,
        dataNascimento: '1948-03-12',
        sexo: 'nao_informado',
        cep: '30140071',
        logradouro: 'Avenida Afonso Pena',
        numero: '200',
        complemento: '',
        bairro: 'Funcionarios',
        cidade: 'Belo Horizonte',
        uf: 'MG',
        motivoCuidado: 'Continuidade consentida do cuidado entre familiares.',
        diagnostico: '',
        planoSaude: '',
        medicoAssistente: '',
        alergias: '',
        medicamentosUso: '',
        responsavelNome: 'Responsavel Transferencia',
        responsavelParentesco: 'Neta',
        contatoEmergencia1Nome: 'Contato Transferencia',
        contatoEmergencia1Telefone: '31966666666',
        contatoEmergencia2Nome: '',
        contatoEmergencia2Telefone: '',
        tipoProntuario: 'tipo1',
      }),
    },
    [201],
  );
  transferPatientId = transferPatient.body.data.id;
  await request(
    `${apiUrl}/pacientes/${transferPatientId}/medicoes`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        medidaEm: '2026-07-26',
        peso: 63,
        observacoes: 'Medicao transferivel.',
      }),
    },
    [201],
  );
  await request(`${apiUrl}/pacientes/${transferPatientId}`, { headers: destinationHeaders }, [404]);

  const transferReason = 'Mudanca consentida da responsabilidade familiar para continuidade.';
  const createTransfer = () =>
    request(
      `${apiUrl}/pacientes/${transferPatientId}/transferencias`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ emailDestino: destinationEmail, motivo: transferReason }),
      },
      [201],
    );
  const cancelableTransfer = await createTransfer();
  await request(
    `${apiUrl}/pacientes-transferencias/${cancelableTransfer.body.data.id}/responder`,
    { method: 'POST', headers: authHeaders, body: JSON.stringify({ aceitar: true }) },
    [404],
  );
  await request(`${apiUrl}/pacientes-transferencias/${cancelableTransfer.body.data.id}/cancelar`, {
    method: 'POST',
    headers: authHeaders,
  });

  const refusedTransfer = await createTransfer();
  const refusedTransferResponse = await request(
    `${apiUrl}/pacientes-transferencias/${refusedTransfer.body.data.id}/responder`,
    { method: 'POST', headers: destinationHeaders, body: JSON.stringify({ aceitar: false }) },
  );
  if (refusedTransferResponse.body.data.status !== 'recusada') {
    throw new Error('Recusa da transferencia nao foi persistida.');
  }

  const expiringTransfer = await createTransfer();
  const transferExpirationNow = new Date(
    new Date(expiringTransfer.body.data.expiraEm).getTime() + 1000,
  ).toISOString();
  await request(
    `${supabaseUrl}/rest/v1/rpc/processar_expiracoes_transferencias_paciente`,
    {
      method: 'POST',
      headers: destinationSupabaseHeaders,
      body: JSON.stringify({ p_agora: transferExpirationNow }),
    },
    [401, 403],
  );
  const firstTransferExpiration = await request(
    `${supabaseUrl}/rest/v1/rpc/processar_expiracoes_transferencias_paciente`,
    {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify({ p_agora: transferExpirationNow }),
    },
  );
  const duplicateTransferExpiration = await request(
    `${supabaseUrl}/rest/v1/rpc/processar_expiracoes_transferencias_paciente`,
    {
      method: 'POST',
      headers: serviceHeaders,
      body: JSON.stringify({ p_agora: transferExpirationNow }),
    },
  );
  if (firstTransferExpiration.body !== 1 || duplicateTransferExpiration.body !== 0) {
    throw new Error('Expiracao da transferencia nao foi idempotente.');
  }

  const acceptedTransfer = await createTransfer();
  const acceptedTransferResponse = await request(
    `${apiUrl}/pacientes-transferencias/${acceptedTransfer.body.data.id}/responder`,
    { method: 'POST', headers: destinationHeaders, body: JSON.stringify({ aceitar: true }) },
  );
  if (acceptedTransferResponse.body.data.status !== 'aceita') {
    throw new Error('Aceite da transferencia nao foi persistido.');
  }
  await request(`${apiUrl}/pacientes/${transferPatientId}`, { headers: authHeaders }, [404]);
  const transferredPatient = await request(`${apiUrl}/pacientes/${transferPatientId}`, {
    headers: destinationHeaders,
  });
  const transferredMeasurements = await request(
    `${apiUrl}/pacientes/${transferPatientId}/medicoes`,
    { headers: destinationHeaders },
  );
  if (
    transferredPatient.body.data.familiaId !== destinationUserId ||
    transferredMeasurements.body.data.length !== 1
  ) {
    throw new Error('Ownership ou medicoes nao acompanharam a transferencia aceita.');
  }
  results.push('paciente_transferencia_consentida_rls_expiracao');

  await request(
    `${apiUrl}/contatos-externos/${contactId}`,
    { method: 'DELETE', headers: authHeaders },
    [204],
  );
  await request(
    `${apiUrl}/materiais/${materialId}`,
    { method: 'DELETE', headers: authHeaders },
    [204],
  );
  results.push('limpeza_recursos_api');

  const realtimeTitle = `Realtime smoke ${suffix}`;
  await confirmarNotificacaoRealtime(accessToken, userId, realtimeTitle, () =>
    request(
      `${supabaseUrl}/rest/v1/notificacoes`,
      {
        method: 'POST',
        headers: serviceHeaders,
        body: JSON.stringify({
          usuario_id: userId,
          tipo: 'estoque_critico',
          titulo: realtimeTitle,
          mensagem: 'Evento sintetico para validar a entrega in-app em tempo real.',
          canal: 'plataforma',
        }),
      },
      [201],
    ),
  );
  results.push('notificacoes_realtime_rls');

  const notifications = await request(`${apiUrl}/notificacoes`, { headers: authHeaders });
  if (!Array.isArray(notifications.body.data)) {
    throw new Error('Listagem de notificacoes invalida.');
  }
  results.push('notificacoes_listadas');

  await request(
    `${apiUrl}/pacientes/${patientId}`,
    { method: 'DELETE', headers: authHeaders },
    [204],
  );
  const patientsAfterDelete = await request(`${apiUrl}/pacientes`, { headers: authHeaders });
  if (patientsAfterDelete.body.data.some((item) => item.id === patientId)) {
    throw new Error('Paciente excluido permaneceu visivel.');
  }
  results.push('paciente_soft_delete_rls');
} finally {
  const cleanupErrors = [];
  async function cleanup(url, options) {
    try {
      await request(url, options, [200, 204]);
    } catch (error) {
      cleanupErrors.push(error);
    }
  }
  const deleteOptions = { method: 'DELETE', headers: serviceHeaders };
  for (const { bucket, path } of mediaObjects) {
    await cleanup(`${supabaseUrl}/storage/v1/object/${bucket}`, {
      ...deleteOptions,
      body: JSON.stringify({ prefixes: [path] }),
    });
  }
  for (const id of [shiftId, ...extraShiftIds].filter(Boolean)) {
    for (const resource of [
      'desistencias_profissional_plantao',
      'avaliacoes',
      'consumos_material',
      'pagamentos',
    ]) {
      await cleanup(`${supabaseUrl}/rest/v1/${resource}?plantao_id=eq.${id}`, deleteOptions);
    }
    await cleanup(`${supabaseUrl}/rest/v1/plantoes?id=eq.${id}`, deleteOptions);
  }
  if (patientId) {
    await cleanup(`${supabaseUrl}/rest/v1/pacientes?id=eq.${patientId}`, deleteOptions);
  }
  if (transferPatientId) {
    await cleanup(
      `${supabaseUrl}/rest/v1/transferencias_paciente?paciente_id=eq.${transferPatientId}`,
      deleteOptions,
    );
    await cleanup(`${supabaseUrl}/rest/v1/pacientes?id=eq.${transferPatientId}`, deleteOptions);
  }
  for (const id of [professionalId, userId, destinationUserId].filter(Boolean)) {
    // Apenas os eventos das contas sintéticas desta execução, após as exclusões auditadas.
    await cleanup(
      `${supabaseUrl}/rest/v1/escala_auditoria?or=(familia_id.eq.${id},profissional_id.eq.${id},ator_id.eq.${id})`,
      deleteOptions,
    );
    await cleanup(`${supabaseUrl}/auth/v1/admin/users/${id}`, deleteOptions);
  }
  if (cleanupErrors.length) {
    throw new AggregateError(
      cleanupErrors,
      'A limpeza do smoke falhou. A execução não foi aprovada.',
    );
  }
}
console.log(JSON.stringify({ ok: true, etapas: results }, null, 2));
