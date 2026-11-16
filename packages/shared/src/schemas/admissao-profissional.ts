import { z } from 'zod';

import { CpfSchema } from './perfil';

const TextoCurtoOpcionalSchema = z.string().trim().max(200).default('');
const TextoLongoOpcionalSchema = z.string().trim().max(4000).default('');
const DataSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const TelefoneOpcionalSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .pipe(z.string().regex(/^$|^\d{10,13}$/, 'Informe um telefone valido'));

export const StatusProfissionalEmpresaSchema = z.enum([
  'entrevistado',
  'aprovado',
  'em_espera',
  'reprovado',
  'ativo_escala',
  'inativo',
]);
export const VinculoProfissionalEmpresaSchema = z.enum(['mei', 'clt', 'a_definir']);
export const CategoriaProfissionalEmpresaSchema = z.enum(['cuidador', 'tecnico', 'enfermeiro']);
export const SituacaoEntrevistaSchema = z.enum(['rascunho', 'finalizada']);
export const ParecerEntrevistaSchema = z.enum(['aprovado', 'em_espera', 'reprovado']);
export const SexoEntrevistaSchema = z.enum(['feminino', 'masculino', 'nao_informado']);
export const TurnoInteresseSchema = z.enum(['dia', 'noite', 'ambos', 'nao']);

export const DadosProfissionalEmpresaRascunhoSchema = z.object({
  nomeCompleto: z.string().trim().max(160).default(''),
  cpf: z.string().trim().default(''),
  dataNascimento: z.string().default(''),
  sexo: SexoEntrevistaSchema.default('nao_informado'),
  rg: TextoCurtoOpcionalSchema,
  naturalidade: TextoCurtoOpcionalSchema,
  tempoCidade: TextoCurtoOpcionalSchema,
  nomePai: TextoCurtoOpcionalSchema,
  nomeMae: TextoCurtoOpcionalSchema,
  estadoCivil: TextoCurtoOpcionalSchema,
  celular: TelefoneOpcionalSchema.default(''),
  celularWhatsapp: z.boolean().default(true),
  telefoneFixo: TelefoneOpcionalSchema.default(''),
  email: z.string().trim().email('Informe um email valido').or(z.literal('')).default(''),
  cep: z.string().transform((value) => value.replace(/\D/g, '')).default(''),
  logradouro: TextoCurtoOpcionalSchema,
  numero: TextoCurtoOpcionalSchema,
  complemento: TextoCurtoOpcionalSchema,
  bairro: TextoCurtoOpcionalSchema,
  cidade: TextoCurtoOpcionalSchema,
  uf: z.string().trim().toUpperCase().max(2).default(''),
  moraComQuem: TextoCurtoOpcionalSchema,
  categoria: CategoriaProfissionalEmpresaSchema.default('cuidador'),
});

export const RespostasEntrevistaSchema = z.object({
  cursoCuidador: z.boolean().nullable().default(null),
  certificadoCuidador: z.boolean().nullable().default(null),
  tecnicoEnfermagem: z.boolean().nullable().default(null),
  numeroCoren: TextoCurtoOpcionalSchema,
  graduacao: z.boolean().nullable().default(null),
  graduacaoDescricao: TextoCurtoOpcionalSchema,
  habilitacao: z.boolean().nullable().default(null),
  habilitacaoTipo: TextoCurtoOpcionalSchema,
  experienciaPresenca: z.boolean().nullable().default(null),
  experienciaPresencaDescricao: TextoLongoOpcionalSchema,
  trabalhaAtualmente: z.boolean().nullable().default(null),
  localTrabalhoAtual: TextoCurtoOpcionalSchema,
  cargaHorariaAtual: TextoCurtoOpcionalSchema,
  turnoAtual: z.enum(['dia', 'noite', '']).default(''),
  escalaParidade: z.enum(['par', 'impar', 'nao_se_aplica', '']).default(''),
  tempoAtuacaoCuidado: TextoCurtoOpcionalSchema,
  profissaoAnterior: TextoLongoOpcionalSchema,
  pacienteDificil: z
    .array(z.enum(['acamado', 'desrespeitoso', 'familia_dificil', 'teimoso']))
    .max(4)
    .default([]),
  turnoInteresse: TurnoInteresseSchema.default('nao'),
  procedimentosNaoSabe: TextoLongoOpcionalSchema,
  plantoesDomiciliares: z.boolean().nullable().default(null),
  pressaoAferir: z.boolean().nullable().default(null),
  pressaoDigital: z.boolean().nullable().default(null),
  pressaoAnalogico: z.boolean().nullable().default(null),
  pressaoValorNormal: TextoCurtoOpcionalSchema,
  pulsoAferir: z.boolean().nullable().default(null),
  pulsoValorNormal: TextoCurtoOpcionalSchema,
  frequenciaRespiratoriaAferir: z.boolean().nullable().default(null),
  frequenciaRespiratoriaValorNormal: TextoCurtoOpcionalSchema,
  temperaturaAferir: z.boolean().nullable().default(null),
  temperaturaValorNormal: TextoCurtoOpcionalSchema,
  saturacaoAferir: z.boolean().nullable().default(null),
  saturacaoValorNormal: TextoCurtoOpcionalSchema,
  banhoCadeira: z.boolean().nullable().default(null),
  transferenciaPaciente: z.boolean().nullable().default(null),
  comunicarSupervisao: TextoLongoOpcionalSchema,
  chamarSamu: TextoLongoOpcionalSchema,
});

export const DadosSensiveisEntrevistaSchema = z.object({
  religiao: TextoCurtoOpcionalSchema,
  temFilhos: z.boolean().nullable().default(null),
  idadesFilhos: z.array(z.number().int().min(0).max(120)).max(20).default([]),
  cuidadoFilhosMenores: TextoLongoOpcionalSchema,
  atividadeFilhosMaiores: TextoLongoOpcionalSchema,
  bebe: z.boolean().nullable().default(null),
  fuma: z.boolean().nullable().default(null),
  usaMedicamento: z.boolean().nullable().default(null),
  medicamentoDescricao: TextoLongoOpcionalSchema,
  necessidadeEspecial: z.boolean().nullable().default(null),
  necessidadeEspecialDescricao: TextoLongoOpcionalSchema,
  problemaSaude: z.boolean().nullable().default(null),
  problemaSaudeDescricao: TextoLongoOpcionalSchema,
  fazTratamento: z.boolean().nullable().default(null),
  tratamentoDescricao: TextoLongoOpcionalSchema,
  alturaCm: z.coerce.number().min(50).max(250).nullable().default(null),
});

export const ReferenciaCandidatoSchema = z.object({
  id: z.string().uuid().optional(),
  nome: z.string().trim().max(160).default(''),
  telefone: TelefoneOpcionalSchema.default(''),
  tempoNaCasa: z.string().trim().max(120).default(''),
});

export const SalvarEntrevistaAdmissaoBodySchema = z.object({
  entrevistadorId: z.string().uuid(),
  dataEntrevista: DataSchema,
  statusCadastro: StatusProfissionalEmpresaSchema.default('entrevistado'),
  vinculo: VinculoProfissionalEmpresaSchema.default('a_definir'),
  etapaAtual: z.number().int().min(0).max(9).default(0),
  versao: z.number().int().nonnegative().default(0),
  profissional: DadosProfissionalEmpresaRascunhoSchema.default({}),
  respostas: RespostasEntrevistaSchema.default({}),
  sensiveis: DadosSensiveisEntrevistaSchema.default({}),
  referencias: z.array(ReferenciaCandidatoSchema).max(10).default([]),
  observacoesGerais: TextoLongoOpcionalSchema,
  parecerFinal: ParecerEntrevistaSchema.nullable().default(null),
  disponibilidadeInformada: TextoLongoOpcionalSchema,
  consentimento: z.boolean().default(false),
  consentimentoEm: z.string().datetime({ offset: true }).nullable().default(null),
});

export const FinalizarEntrevistaAdmissaoBodySchema = SalvarEntrevistaAdmissaoBodySchema.superRefine(
  (value, context) => {
    const profissional = value.profissional;
    if (profissional.nomeCompleto.trim().length < 5) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['profissional', 'nomeCompleto'], message: 'Informe o nome completo' });
    }
    const cpf = CpfSchema.safeParse(profissional.cpf);
    if (!cpf.success) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['profissional', 'cpf'], message: 'Informe um CPF valido' });
    }
    if (!DataSchema.safeParse(profissional.dataNascimento).success) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['profissional', 'dataNascimento'], message: 'Informe a data de nascimento' });
    }
    if (profissional.celular.length < 10) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['profissional', 'celular'], message: 'Informe o celular' });
    }
    if (!value.parecerFinal) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['parecerFinal'], message: 'Informe o parecer final' });
    }
    if (!value.consentimento) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['consentimento'], message: 'Registre o consentimento do candidato' });
    }
  },
);

export const EntrevistaAdmissaoIdParamSchema = z.object({ entrevistaId: z.string().uuid() });
export const ProfissionalEmpresaIdParamSchema = z.object({ profissionalId: z.string().uuid() });
export const ListarProfissionaisEmpresaQuerySchema = z.object({
  busca: z.string().trim().max(120).default(''),
  status: StatusProfissionalEmpresaSchema.optional(),
  categoria: CategoriaProfissionalEmpresaSchema.optional(),
  cursoCuidador: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  tecnicoEnfermagem: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  habilitacao: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  turnoInteresse: TurnoInteresseSchema.optional(),
});

export const TipoAnexoEntrevistaSchema = z.enum([
  'foto_perfil',
  'ficha_papel',
  'certificado_curso',
  'documento_foto',
  'comprovante_endereco',
  'cartao_cnpj',
]);
export const SolicitarUploadEntrevistaBodySchema = z.object({
  tipo: TipoAnexoEntrevistaSchema,
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  tamanhoBytes: z.number().int().positive().max(10 * 1024 * 1024),
});
export const ConfirmarUploadEntrevistaBodySchema = SolicitarUploadEntrevistaBodySchema.extend({
  path: z.string().min(10).max(500),
});

export const EntrevistadorAdmissaoSchema = z.object({
  id: z.string().uuid(),
  nome: z.string().min(1),
  tipo: z.enum(['admin', 'gestor_escala']),
});

export const ProfissionalEmpresaResumoSchema = z.object({
  id: z.string().uuid(),
  nomeCompleto: z.string(),
  cpf: z.string().max(11),
  celular: z.string(),
  categoria: CategoriaProfissionalEmpresaSchema,
  status: StatusProfissionalEmpresaSchema,
  vinculo: VinculoProfissionalEmpresaSchema,
  cursoCuidador: z.boolean().nullable(),
  tecnicoEnfermagem: z.boolean().nullable(),
  habilitacao: z.boolean().nullable(),
  turnoInteresse: TurnoInteresseSchema.nullable(),
  possuiLogin: z.boolean(),
  entrevistaId: z.string().uuid().nullable(),
  entrevistaSituacao: SituacaoEntrevistaSchema.nullable(),
  entrevistadorNome: z.string(),
  dataEntrevista: DataSchema,
  fotoUrl: z.string().url().nullable(),
  atualizadoEm: z.string().datetime({ offset: true }),
});

export const AnexoEntrevistaSchema = z.object({
  id: z.string().uuid(),
  tipo: TipoAnexoEntrevistaSchema,
  mimeType: z.string(),
  tamanhoBytes: z.number().int().positive(),
  criadoEm: z.string().datetime({ offset: true }),
  url: z.string().url(),
});

export const EntrevistaAdmissaoDetalheSchema = SalvarEntrevistaAdmissaoBodySchema.extend({
  id: z.string().uuid(),
  profissionalId: z.string().uuid().nullable(),
  entrevistadorNome: z.string(),
  situacao: SituacaoEntrevistaSchema,
  criadoEm: z.string().datetime({ offset: true }),
  atualizadoEm: z.string().datetime({ offset: true }),
  finalizadoEm: z.string().datetime({ offset: true }).nullable(),
  anexos: z.array(AnexoEntrevistaSchema),
});

export type StatusProfissionalEmpresa = z.infer<typeof StatusProfissionalEmpresaSchema>;
export type SalvarEntrevistaAdmissaoBody = z.infer<typeof SalvarEntrevistaAdmissaoBodySchema>;
export type FinalizarEntrevistaAdmissaoBody = z.infer<typeof FinalizarEntrevistaAdmissaoBodySchema>;
export type ReferenciaCandidato = z.infer<typeof ReferenciaCandidatoSchema>;
export type ListarProfissionaisEmpresaQuery = z.infer<typeof ListarProfissionaisEmpresaQuerySchema>;
export type TipoAnexoEntrevista = z.infer<typeof TipoAnexoEntrevistaSchema>;
export type EntrevistadorAdmissao = z.infer<typeof EntrevistadorAdmissaoSchema>;
export type ProfissionalEmpresaResumo = z.infer<typeof ProfissionalEmpresaResumoSchema>;
export type EntrevistaAdmissaoDetalhe = z.infer<typeof EntrevistaAdmissaoDetalheSchema>;
export type AnexoEntrevista = z.infer<typeof AnexoEntrevistaSchema>;
