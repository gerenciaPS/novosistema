import { z } from 'zod';

const DataOpcionalSchema = z.string().regex(/^$|^\d{4}-\d{2}-\d{2}$/, 'Informe uma data valida');
const CpfOpcionalSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .pipe(z.string().regex(/^$|^\d{11}$/, 'Informe um CPF valido'));
const TelefoneSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .pipe(z.string().regex(/^\d{10,13}$/, 'Informe um telefone valido'));
const TelefoneOpcionalSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .pipe(z.string().regex(/^$|^\d{10,13}$/, 'Informe um telefone valido'));
const CepOpcionalSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .pipe(z.string().regex(/^$|^\d{8}$/, 'Informe um CEP valido'));
const TextoOpcionalSchema = z.string().trim().max(200).default('');

export const FamiliaEmpresaInputSchema = z.object({
  nomeResponsavel: z.string().trim().min(3, 'Informe o nome do responsavel').max(160),
  cpf: CpfOpcionalSchema.default(''),
  telefone: TelefoneSchema,
  email: z.string().trim().email('Informe um email valido').or(z.literal('')).default(''),
  parentesco: z.string().trim().max(80).default(''),
  cep: CepOpcionalSchema.default(''),
  logradouro: TextoOpcionalSchema,
  numero: z.string().trim().max(30).default(''),
  complemento: TextoOpcionalSchema,
  bairro: TextoOpcionalSchema,
  cidade: TextoOpcionalSchema,
  uf: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^$|^[A-Z]{2}$/, 'Informe uma UF valida')
    .default(''),
  observacoes: z.string().trim().max(2000).default(''),
  ativo: z.boolean().default(true),
});

export const ClienteAssistidoEmpresaInputSchema = z.object({
  familiaEmpresaId: z.string().uuid('Selecione a familia responsavel'),
  nomeCompleto: z.string().trim().min(3, 'Informe o nome do cliente').max(160),
  cpf: CpfOpcionalSchema.default(''),
  dataNascimento: DataOpcionalSchema.default(''),
  sexo: z.enum(['feminino', 'masculino', 'nao_informado']).default('nao_informado'),
  telefone: TelefoneOpcionalSchema.default(''),
  cep: CepOpcionalSchema.default(''),
  logradouro: TextoOpcionalSchema,
  numero: z.string().trim().max(30).default(''),
  complemento: TextoOpcionalSchema,
  bairro: TextoOpcionalSchema,
  cidade: TextoOpcionalSchema,
  uf: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^$|^[A-Z]{2}$/, 'Informe uma UF valida')
    .default(''),
  necessidadesCuidado: z.string().trim().max(4000).default(''),
  observacoes: z.string().trim().max(2000).default(''),
  ativo: z.boolean().default(true),
});

export const ListarCadastrosEmpresaQuerySchema = z.object({
  busca: z.string().trim().max(120).default(''),
  ativo: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  familiaEmpresaId: z.string().uuid().optional(),
});

export const CadastroEmpresaIdParamSchema = z.object({ id: z.string().uuid() });

export const FamiliaEmpresaSchema = FamiliaEmpresaInputSchema.extend({
  id: z.string().uuid(),
  usuarioId: z.string().uuid().nullable(),
  criadoEm: z.string().datetime({ offset: true }),
  atualizadoEm: z.string().datetime({ offset: true }),
});

export const ClienteAssistidoEmpresaSchema = ClienteAssistidoEmpresaInputSchema.extend({
  id: z.string().uuid(),
  pacienteId: z.string().uuid().nullable(),
  familiaNome: z.string(),
  criadoEm: z.string().datetime({ offset: true }),
  atualizadoEm: z.string().datetime({ offset: true }),
});

export type FamiliaEmpresaInput = z.output<typeof FamiliaEmpresaInputSchema>;
export type ClienteAssistidoEmpresaInput = z.output<typeof ClienteAssistidoEmpresaInputSchema>;
export type ListarCadastrosEmpresaQuery = z.output<typeof ListarCadastrosEmpresaQuerySchema>;
export type FamiliaEmpresa = z.infer<typeof FamiliaEmpresaSchema>;
export type ClienteAssistidoEmpresa = z.infer<typeof ClienteAssistidoEmpresaSchema>;
