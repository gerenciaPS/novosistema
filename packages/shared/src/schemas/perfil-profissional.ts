import { z } from 'zod';

import { CpfSchema } from './perfil';
import { DocumentoProfissionalSchema } from './perfil-midias';

const TextoSchema = z.string().trim().min(2).max(150);
const TelefoneSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .pipe(z.string().regex(/^\d{10,13}$/, 'Informe um telefone valido'));
const PrecoSchema = z.preprocess(
  (value) => (value === '' || value === null ? undefined : value),
  z.coerce.number().positive().max(100_000).optional(),
);
const ListaTextoSchema = z.array(z.string().trim().min(2).max(200)).max(20).default([]);

export const CategoriaAtuacaoProfissionalSchema = z.enum(['plantao', 'assistente']);
export const ProfissaoAssistenteSchema = z.enum([
  'medico',
  'fisioterapeuta',
  'terapeuta_ocupacional',
  'psicologo',
  'nutricionista',
  'fonoaudiologo',
  'gerontologo',
  'outro',
]);
export const ConselhoProfissionalSchema = z.enum([
  'COREN',
  'CRM',
  'CREFITO',
  'CRP',
  'CRN',
  'CREFONO',
  'OUTRO',
  'SEM_CONSELHO',
]);
export const SituacaoRegistroSchema = z.enum([
  'ativo',
  'provisorio',
  'vencido',
  'suspenso',
  'outro',
]);

export const ReferenciaProfissionalSchema = z
  .object({
    nome: z.string().trim().min(3, 'Informe o nome da referencia').max(150),
    vinculo: z.string().trim().min(2, 'Informe o vinculo profissional').max(100),
    telefone: z
      .string()
      .transform((value) => value.replace(/\D/g, ''))
      .pipe(z.string().regex(/^\d{10,13}$/, 'Informe o telefone da referencia')),
    email: z
      .string()
      .trim()
      .email('Informe um email valido')
      .max(200)
      .or(z.literal(''))
      .default(''),
  })
  .refine((value) => value.telefone || value.email, 'Informe um contato para a referencia');

export const DiaSemanaSchema = z.enum([
  'domingo',
  'segunda',
  'terca',
  'quarta',
  'quinta',
  'sexta',
  'sabado',
]);

export const DisponibilidadeSchema = z
  .array(
    z
      .object({
        dia: DiaSemanaSchema,
        inicio: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
        fim: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      })
      .refine((value) => value.inicio < value.fim, 'O horario final deve ser posterior ao inicial'),
  )
  .min(1, 'Informe pelo menos um periodo disponivel');

const BaseProfissionalSchema = z.object({
  nomeCompleto: z.string().trim().min(5, 'Informe o nome completo').max(150),
  cpf: CpfSchema,
  rg: z.string().trim().min(5, 'Informe o RG').max(30),
  dataNascimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  telefone: TelefoneSchema,
  cep: z
    .string()
    .transform((value) => value.replace(/\D/g, ''))
    .pipe(z.string().regex(/^\d{8}$/, 'Informe um CEP valido')),
  logradouro: TextoSchema,
  numero: z.string().trim().min(1).max(20),
  complemento: z.string().trim().max(100).optional().default(''),
  bairro: TextoSchema,
  cidade: TextoSchema,
  uf: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/),
  formacao: z.string().trim().min(5, 'Informe sua formacao').max(500),
  experienciaAnos: z.coerce.number().int().min(0).max(80),
  experienciaProfissional: z
    .string()
    .trim()
    .min(20, 'Descreva sua experiencia profissional')
    .max(2000),
  locaisTrabalho: ListaTextoSchema,
  casosClinicos: ListaTextoSchema,
  cursos: ListaTextoSchema,
  referenciasProfissionais: z
    .array(ReferenciaProfissionalSchema)
    .min(1, 'Informe pelo menos uma referencia profissional')
    .max(5),
  bio: z.string().trim().min(100, 'A descricao deve ter pelo menos 100 caracteres').max(1000),
  modoTrabalho: z
    .string()
    .trim()
    .min(30, 'Descreva como voce organiza o cuidado ou atendimento')
    .max(1000),
});

const RegistroCorenSchema = {
  registroProfissional: z.string().trim().min(3, 'Informe o numero do COREN').max(50),
  conselho: z.literal('COREN'),
  ufConselho: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'Informe a UF do COREN'),
  categoriaRegistro: z.string().trim().min(2, 'Informe a categoria do registro').max(50),
  situacaoRegistro: SituacaoRegistroSchema,
  validadeRegistro: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .or(z.literal(''))
    .default(''),
};

const AtuacaoPlantaoSchema = {
  categoriaAtuacao: z.literal('plantao'),
  valorHora: PrecoSchema,
  valorPlantao: PrecoSchema,
  raioAtuacaoKm: z.coerce.number().int().min(1).max(200),
  disponibilidade: DisponibilidadeSchema,
};

const AssistenteSchema = BaseProfissionalSchema.extend({
  tipo: z.literal('assistente'),
  categoriaAtuacao: z.literal('assistente'),
  profissaoAssistente: ProfissaoAssistenteSchema,
  outraProfissao: z.string().trim().max(100).default(''),
  especialidade: z.string().trim().min(2, 'Informe a especialidade').max(100),
  conselho: ConselhoProfissionalSchema,
  registroProfissional: z.string().trim().max(50).default(''),
  ufConselho: z.string().trim().toUpperCase().max(2).default(''),
  categoriaRegistro: z.string().trim().max(50).default(''),
  situacaoRegistro: SituacaoRegistroSchema.or(z.literal('')).default(''),
  validadeRegistro: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .or(z.literal(''))
    .default(''),
});

const conselhoPorProfissao: Partial<Record<z.infer<typeof ProfissaoAssistenteSchema>, string>> = {
  medico: 'CRM',
  fisioterapeuta: 'CREFITO',
  terapeuta_ocupacional: 'CREFITO',
  psicologo: 'CRP',
  nutricionista: 'CRN',
  fonoaudiologo: 'CREFONO',
};

export const SalvarPerfilProfissionalBodySchema = z
  .discriminatedUnion('tipo', [
    BaseProfissionalSchema.extend({
      tipo: z.literal('cuidador'),
      profissao: z.literal('cuidador'),
      ...AtuacaoPlantaoSchema,
    }),
    BaseProfissionalSchema.extend({
      tipo: z.literal('tecnico'),
      profissao: z.literal('tecnico_enfermagem'),
      ...AtuacaoPlantaoSchema,
      ...RegistroCorenSchema,
    }),
    BaseProfissionalSchema.extend({
      tipo: z.literal('enfermeiro'),
      profissao: z.literal('enfermeiro'),
      ...AtuacaoPlantaoSchema,
      ...RegistroCorenSchema,
      especializacoes: ListaTextoSchema,
    }),
    AssistenteSchema,
  ])
  .superRefine((value, context) => {
    if (value.tipo !== 'assistente') {
      if (!value.valorHora && !value.valorPlantao) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Informe o valor por hora ou por plantao',
          path: ['valorHora'],
        });
      }
      return;
    }

    if (value.profissaoAssistente === 'outro' && value.outraProfissao.length < 2) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Informe a profissao',
        path: ['outraProfissao'],
      });
    }

    const conselhoEsperado = conselhoPorProfissao[value.profissaoAssistente];
    if (conselhoEsperado && value.conselho !== conselhoEsperado) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: `O conselho desta profissao deve ser ${conselhoEsperado}`,
        path: ['conselho'],
      });
    }

    const exigeRegistro = value.conselho !== 'SEM_CONSELHO';
    if (exigeRegistro && value.registroProfissional.length < 3) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Informe o numero do registro profissional',
        path: ['registroProfissional'],
      });
    }
    if (exigeRegistro && !/^[A-Z]{2}$/.test(value.ufConselho)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Informe a UF do conselho',
        path: ['ufConselho'],
      });
    }
  });

export const PerfilProfissionalSchema = SalvarPerfilProfissionalBodySchema.and(
  z.object({
    id: z.string().uuid(),
    usuarioId: z.string().uuid(),
    email: z.string().email(),
    fotoUrl: z.string().nullable(),
    videoApresentacaoUrl: z.string().nullable(),
    perfilCompleto: z.boolean(),
    participaPlantoes: z.boolean(),
    documentosEnviados: z.array(z.string()),
    documentos: z.array(DocumentoProfissionalSchema),
    pendencias: z.array(z.string()),
  }),
);

export type SalvarPerfilProfissionalBody = z.output<typeof SalvarPerfilProfissionalBodySchema>;
export type SalvarPerfilProfissionalInput = z.input<typeof SalvarPerfilProfissionalBodySchema>;
export type PerfilProfissional = z.infer<typeof PerfilProfissionalSchema>;
export type Disponibilidade = z.infer<typeof DisponibilidadeSchema>;
export type ProfissaoAssistente = z.infer<typeof ProfissaoAssistenteSchema>;
export type ConselhoProfissional = z.infer<typeof ConselhoProfissionalSchema>;
