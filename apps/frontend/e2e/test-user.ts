import { createClient } from '@supabase/supabase-js';
import type { SolicitarUploadPerfilBody, UploadPerfilTicket } from '@quero-cuidar/shared';
import fs from 'node:fs';
import path from 'node:path';

export interface TestUser {
  id: string;
  email: string;
  password: string;
  remove: () => Promise<void>;
}

type LocalUserType = 'familia' | 'cuidador' | 'tecnico' | 'enfermeiro' | 'assistente' | 'admin';

const localApiUrl = process.env.E2E_API_URL ?? 'http://localhost:3001/api/v1';
const localApiLocation = new URL(localApiUrl);
export const localFrontendOrigin = `${localApiLocation.protocol}//${localApiLocation.hostname}:5173`;

function cpfDigit(value: string, initialWeight: number) {
  const total = [...value].reduce(
    (sum, digit, index) => sum + Number(digit) * (initialWeight - index),
    0,
  );
  const remainder = total % 11;
  return remainder < 2 ? '0' : String(11 - remainder);
}

export function localTestCpf(offset = 0) {
  const numericSeed = (Date.now() + offset) % 1_000_000_000;
  const base = String(numericSeed).padStart(9, '1');
  const firstDigit = cpfDigit(base, 10);
  return `${base}${firstDigit}${cpfDigit(`${base}${firstDigit}`, 11)}`;
}

function readBackendEnv() {
  const envPath = path.resolve(process.cwd(), '../backend/.env');
  if (!fs.existsSync(envPath)) return {};

  return Object.fromEntries(
    fs
      .readFileSync(envPath, 'utf8')
      .split(/\r?\n/)
      .filter((line) => /^[A-Za-z_][A-Za-z0-9_]*=/.test(line))
      .map((line) => {
        const separator = line.indexOf('=');
        return [line.slice(0, separator), line.slice(separator + 1)];
      }),
  );
}

export function localTestServices() {
  const backendEnv = readBackendEnv();
  const supabaseUrl = process.env.SUPABASE_URL ?? backendEnv.SUPABASE_URL;
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? backendEnv.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Credenciais do Supabase local ausentes para o E2E.');
  }

  const hostname = new URL(supabaseUrl).hostname;
  if (!['127.0.0.1', 'localhost', '::1'].includes(hostname)) {
    throw new Error('O E2E recusa criar usuarios fora do Supabase local.');
  }

  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return { client, supabaseUrl };
}

export async function removeLocalTestUserById(userId: string) {
  const { client } = localTestServices();

  const { data: plantoes, error: plantoesError } = await client
    .from('plantoes')
    .select('id')
    .or(`familia_id.eq.${userId},profissional_id.eq.${userId},cancelado_por.eq.${userId}`);
  if (plantoesError) throw plantoesError;

  const plantaoIds = (plantoes ?? []).map(({ id }) => id as string);
  if (plantaoIds.length) {
    for (const table of ['avaliacoes', 'consumos_material', 'pagamentos'] as const) {
      const { error } = await client.from(table).delete().in('plantao_id', plantaoIds);
      if (error) throw error;
    }
    const { error: removePlantoesError } = await client
      .from('plantoes')
      .delete()
      .in('id', plantaoIds);
    if (removePlantoesError) throw removePlantoesError;
  }

  // A auditoria operacional é intencionalmente restritiva em produção. No banco local,
  // removemos apenas eventos ligados ao usuário sintético depois das exclusões auditadas.
  const { error: auditError } = await client
    .from('escala_auditoria')
    .delete()
    .or(`familia_id.eq.${userId},profissional_id.eq.${userId},ator_id.eq.${userId}`);
  if (auditError) throw auditError;

  let lastError: unknown;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const { error: removeError } = await client.auth.admin.deleteUser(userId);
      if (!removeError) return;
      lastError = removeError;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
  }
  throw lastError;
}

export async function createLocalTestUser(tipo: LocalUserType): Promise<TestUser> {
  const { client } = localTestServices();
  const email = `e2e.${tipo}.${Date.now()}@example.test`;
  const password = 'Teste#E2E2026';
  const { data, error } = await client.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { tipo, aceite_termos: true },
  });

  if (error || !data.user) throw error ?? new Error('Usuario E2E nao foi criado.');

  return {
    id: data.user.id,
    email,
    password,
    remove: () => removeLocalTestUserById(data.user.id),
  };
}

export function createLocalFamilyTestUser() {
  return createLocalTestUser('familia');
}

export async function localBackendPost<T>(path: string, accessToken: string, body: unknown) {
  const response = await fetch(`${localApiUrl}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`Falha local ${response.status} em ${path}: ${await response.text()}`);
  }
  return (await response.json()) as T;
}

export async function loginLocalTestUser(user: TestUser) {
  const response = await fetch(`${localApiUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: user.email, senha: user.password }),
  });
  if (!response.ok) throw new Error(`Login da fixture falhou: ${response.status}`);
  const body = (await response.json()) as { data: { accessToken: string } };
  return body.data.accessToken;
}

export async function uploadLocalProfessionalMedia(accessToken: string) {
  const { client } = localTestServices();
  const pdf = new Blob(['%PDF-1.4\n% E2E local\n%%EOF'], { type: 'application/pdf' });
  const photo = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' });
  const video = new Blob(['webm-e2e-local'], { type: 'video/webm' });
  const fixtures: Array<{ input: SolicitarUploadPerfilBody; file: Blob }> = [
    {
      input: { tipo: 'foto_ao_vivo', mimeType: 'image/jpeg', tamanhoBytes: photo.size },
      file: photo,
    },
    {
      input: {
        tipo: 'video_apresentacao',
        mimeType: 'video/webm',
        tamanhoBytes: video.size,
        duracaoSegundos: 60,
      },
      file: video,
    },
    ...(['identificacao_frente', 'identificacao_verso', 'comprovante_endereco'] as const).map(
      (tipoDocumento) => ({
        input: {
          tipo: 'documento' as const,
          tipoDocumento,
          mimeType: 'application/pdf' as const,
          tamanhoBytes: pdf.size,
        },
        file: pdf,
      }),
    ),
  ];
  const uploaded: Array<{ bucket: string; path: string }> = [];

  async function cleanup() {
    for (const bucket of new Set(uploaded.map((item) => item.bucket))) {
      const paths = uploaded.filter((item) => item.bucket === bucket).map((item) => item.path);
      if (paths.length) await client.storage.from(bucket).remove(paths);
    }
  }

  try {
    for (const fixture of fixtures) {
      const ticketResponse = await localBackendPost<{ data: UploadPerfilTicket }>(
        '/perfil/midias/upload-url',
        accessToken,
        fixture.input,
      );
      const ticket = ticketResponse.data;
      const { error } = await client.storage
        .from(ticket.bucket)
        .uploadToSignedUrl(ticket.path, ticket.token, fixture.file, {
          contentType: fixture.input.mimeType,
        });
      if (error) throw error;
      uploaded.push({ bucket: ticket.bucket, path: ticket.path });
      await localBackendPost('/perfil/midias/confirmar', accessToken, {
        ...fixture.input,
        path: ticket.path,
      });
    }
    return cleanup;
  } catch (error) {
    await cleanup();
    throw error;
  }
}

export async function setLocalProfessionalCoordinates(userId: string) {
  const { client } = localTestServices();
  const { error } = await client
    .from('perfis_profissional')
    .update({ latitude: -19.9321, longitude: -43.9381 })
    .eq('usuario_id', userId);
  if (error) throw error;
}

export async function seedLocalCaregiverReadyData(user: TestUser) {
  const accessToken = await loginLocalTestUser(user);
  await localBackendPost('/perfil/profissional', accessToken, {
    tipo: 'cuidador',
    profissao: 'cuidador',
    categoriaAtuacao: 'plantao',
    nomeCompleto: 'Cuidador Plantao E2E',
    cpf: localTestCpf(50_000),
    rg: 'MG6677889',
    dataNascimento: '1987-03-18',
    telefone: '31944440000',
    cep: '30140071',
    logradouro: 'Avenida Afonso Pena',
    numero: '1300',
    complemento: '',
    bairro: 'Funcionarios',
    cidade: 'Belo Horizonte',
    uf: 'MG',
    formacao: 'Curso profissional de cuidador de pessoas idosas.',
    experienciaAnos: 7,
    experienciaProfissional:
      'Experiencia em cuidado domiciliar, mobilidade e acompanhamento de rotinas diarias.',
    locaisTrabalho: ['Residencia Assistida Local'],
    casosClinicos: ['Alzheimer', 'mobilidade reduzida'],
    cursos: ['Primeiros socorros'],
    referenciasProfissionais: [
      {
        nome: 'Referencia Profissional',
        vinculo: 'Supervisora',
        telefone: '31955550000',
        email: '',
      },
    ],
    bio: 'Cuidador dedicado ao atendimento humanizado de pessoas idosas, com experiencia em mobilidade, companhia, higiene e organizacao segura da rotina familiar.',
    modoTrabalho:
      'Organizo o cuidado com comunicacao clara, registro da rotina e respeito aos limites definidos pela familia.',
    valorHora: 35,
    raioAtuacaoKm: 50,
    disponibilidade: [{ dia: 'segunda', inicio: '08:00', fim: '18:00' }],
  });
  const cleanup = await uploadLocalProfessionalMedia(accessToken);
  await setLocalProfessionalCoordinates(user.id);
  return cleanup;
}

export async function seedLocalFamilySearchData(user: TestUser) {
  const accessToken = await loginLocalTestUser(user);
  await localBackendPost('/perfil/familia', accessToken, {
    nomeCompleto: 'Familia Busca E2E',
    cpf: localTestCpf(20_000),
    rg: 'MG1122334',
    dataNascimento: '1980-06-15',
    telefone: '31999990000',
    cep: '30140071',
    logradouro: 'Avenida Afonso Pena',
    numero: '1500',
    complemento: '',
    bairro: 'Funcionarios',
    cidade: 'Belo Horizonte',
    uf: 'MG',
    nomePai: 'Pai Busca',
    nomeMae: 'Mae Busca',
    contatoEmergencia1Nome: 'Contato Busca Um',
    contatoEmergencia1Telefone: '31988880000',
    contatoEmergencia2Nome: 'Contato Busca Dois',
    contatoEmergencia2Telefone: '31977770000',
    comoFicouSabendo: 'indicacao',
  });

  const { client } = localTestServices();
  const { data, error } = await client
    .from('pacientes')
    .insert({
      familia_id: user.id,
      nome_completo: 'Pessoa Assistida Busca E2E',
      cpf: localTestCpf(30_000),
      rg: 'MG4433221',
      data_nascimento: '1945-02-10',
      sexo: 'feminino',
      cep: '30140071',
      logradouro: 'Avenida Afonso Pena',
      numero: '1500',
      complemento: '',
      bairro: 'Funcionarios',
      cidade: 'Belo Horizonte',
      uf: 'MG',
      latitude: -19.9321,
      longitude: -43.9381,
      motivo_cuidado: 'Apoio cotidiano e acompanhamento de mobilidade.',
      diagnostico: '',
      peso: 65,
      altura: 1.62,
      plano_saude: '',
      medico_assistente: '',
      alergias: '',
      medicamentos_uso: '',
      responsavel_nome: 'Familia Busca E2E',
      responsavel_parentesco: 'Filha',
      contato_emergencia_1_nome: 'Contato Busca Um',
      contato_emergencia_1_telefone: '31988880000',
      contato_emergencia_2_nome: '',
      contato_emergencia_2_telefone: '',
      tipo_prontuario: 'tipo2',
    })
    .select('id')
    .single<{ id: string }>();
  if (error) throw error;
  return data.id;
}
