import { z } from 'zod';

import { CpfSchema } from './perfil';

const TextoSchema = z
  .string()
  .trim()
  .min(2, 'Informe este campo')
  .max(200, 'O campo deve ter no maximo 200 caracteres');
const TextoOpcionalSchema = z.string().trim().max(1000).default('');
const TelefoneSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .pipe(z.string().regex(/^\d{10,13}$/, 'Informe um telefone valido'));
const NumeroOpcionalSchema = (max: number) =>
  z.preprocess(
    (value) => (value === '' || value === null ? undefined : value),
    z.coerce.number().positive().max(max).optional(),
  );

export const SexoPacienteSchema = z.enum(['masculino', 'feminino', 'nao_informado']);
export const TipoProntuarioSchema = z.enum(['tipo1', 'tipo2', 'tipo3']);

const PacienteDadosSchema = z.object({
  nomeCompleto: z.string().trim().min(5, 'Informe o nome completo').max(200),
  cpf: CpfSchema,
  rg: z.string().trim().min(5, 'Informe o RG').max(30),
  dataNascimento: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe uma data de nascimento valida')
    .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'Informe uma data valida'),
  sexo: SexoPacienteSchema,
  cep: z
    .string()
    .transform((value) => value.replace(/\D/g, ''))
    .pipe(z.string().regex(/^\d{8}$/, 'Informe um CEP valido')),
  logradouro: TextoSchema,
  numero: z.string().trim().min(1, 'Informe o numero').max(20),
  complemento: z.string().trim().max(100).default(''),
  bairro: TextoSchema,
  cidade: TextoSchema,
  uf: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'Informe a UF'),
  motivoCuidado: z.string().trim().min(10, 'Descreva o motivo do cuidado').max(2000),
  diagnostico: TextoOpcionalSchema,
  peso: NumeroOpcionalSchema(500),
  altura: NumeroOpcionalSchema(3),
  planoSaude: z.string().trim().max(100).default(''),
  medicoAssistente: z.string().trim().max(200).default(''),
  alergias: TextoOpcionalSchema,
  medicamentosUso: TextoOpcionalSchema,
  responsavelNome: TextoSchema,
  responsavelParentesco: z.string().trim().min(2).max(100),
  contatoEmergencia1Nome: TextoSchema,
  contatoEmergencia1Telefone: TelefoneSchema,
  contatoEmergencia2Nome: z.string().trim().max(200).default(''),
  contatoEmergencia2Telefone: z
    .string()
    .transform((value) => value.replace(/\D/g, ''))
    .pipe(
      z
        .string()
        .regex(/^\d{10,13}$/, 'Informe um telefone valido')
        .or(z.literal('')),
    )
    .default(''),
  tipoProntuario: z
    .union([TipoProntuarioSchema, z.literal('').transform(() => undefined)])
    .optional(),
});

export const CriarPacienteBodySchema = PacienteDadosSchema.superRefine((value, context) => {
  const segundoContatoIncompleto =
    Boolean(value.contatoEmergencia2Nome) !== Boolean(value.contatoEmergencia2Telefone);
  if (segundoContatoIncompleto) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Preencha o nome e o telefone do segundo contato',
      path: ['contatoEmergencia2Nome'],
    });
  }
});

export const AtualizarPacienteBodySchema = PacienteDadosSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  'Informe ao menos um campo para atualizar',
);

export const PacienteIdParamSchema = z.object({ id: z.string().uuid() });

export const FotoPacienteMimeSchema = z.enum(['image/jpeg', 'image/png', 'image/webp']);
export const SolicitarFotoPacienteBodySchema = z.object({
  mimeType: FotoPacienteMimeSchema,
  tamanhoBytes: z
    .number()
    .int()
    .positive()
    .max(5 * 1024 * 1024),
});
export const ConfirmarFotoPacienteBodySchema = SolicitarFotoPacienteBodySchema.extend({
  path: z.string().min(10).max(500),
});
export const FotoPacienteUploadTicketSchema = z.object({
  bucket: z.literal('fotos-pacientes'),
  path: z.string().min(10).max(500),
  token: z.string().min(1),
});

const DataMedicaoPacienteSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data da medição')
  .refine((value) => {
    const data = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === value;
  }, 'Informe uma data válida');
const MedicaoPacienteDadosSchema = z.object({
  medidaEm: DataMedicaoPacienteSchema,
  peso: NumeroOpcionalSchema(500),
  altura: NumeroOpcionalSchema(3),
  observacoes: z.string().trim().max(500).default(''),
});
export const CriarMedicaoPacienteBodySchema = MedicaoPacienteDadosSchema.refine(
  (value) => value.peso !== undefined || value.altura !== undefined,
  {
    message: 'Informe peso ou altura.',
  },
);
export const MedicaoPacienteSchema = MedicaoPacienteDadosSchema.extend({
  id: z.string().uuid(),
  pacienteId: z.string().uuid(),
  criadoEm: z.string().datetime({ offset: true }),
});
export const MedicaoPacienteIdParamSchema = z.object({ medicaoId: z.string().uuid() });

export const StatusTransferenciaPacienteSchema = z.enum([
  'pendente',
  'aceita',
  'recusada',
  'cancelada',
  'expirada',
]);
export const SolicitarTransferenciaPacienteBodySchema = z.object({
  emailDestino: z.string().trim().email().max(200),
  motivo: z.string().trim().min(10).max(500),
});
export const TransferenciaPacienteSchema = z.object({
  id: z.string().uuid(),
  pacienteId: z.string().uuid(),
  familiaOrigemId: z.string().uuid(),
  familiaDestinoId: z.string().uuid(),
  pacienteNome: z.string(),
  familiaOrigemNome: z.string(),
  motivo: z.string(),
  status: StatusTransferenciaPacienteSchema,
  criadoEm: z.string().datetime({ offset: true }),
  expiraEm: z.string().datetime({ offset: true }),
  respondidoEm: z.string().datetime({ offset: true }).nullable(),
});
export const TransferenciaPacienteIdParamSchema = z.object({
  transferenciaId: z.string().uuid(),
});
export const ResponderTransferenciaPacienteBodySchema = z.object({ aceitar: z.boolean() });

export const PacienteSchema = PacienteDadosSchema.omit({ tipoProntuario: true }).extend({
  id: z.string().uuid(),
  familiaId: z.string().uuid(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  imc: z.number().nullable(),
  tipoProntuario: TipoProntuarioSchema,
  fotoUrl: z.string().nullable(),
  criadoEm: z.string().datetime({ offset: true }),
  atualizadoEm: z.string().datetime({ offset: true }),
});

export function calcularImc(peso?: number, altura?: number) {
  if (!peso || !altura) return null;
  return Math.round((peso / (altura * altura)) * 100) / 100;
}

const altaComplexidade = [
  'traqueostomia',
  'ventilacao',
  'oxigenio',
  'sonda',
  'gastrostomia',
  'insulina',
  'endovenosa',
  'intravenosa',
  'curativo complexo',
];
const apoioAvd = [
  'demencia',
  'alzheimer',
  'parkinson',
  'acamado',
  'mobilidade',
  'higiene',
  'alimentacao',
  'medicamento',
  'avd',
];

export function sugerirTipoProntuario(input: {
  motivoCuidado: string;
  diagnostico?: string;
  medicamentosUso?: string;
}) {
  const texto = `${input.motivoCuidado} ${input.diagnostico ?? ''} ${input.medicamentosUso ?? ''}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (altaComplexidade.some((termo) => texto.includes(termo))) return 'tipo3' as const;
  if (apoioAvd.some((termo) => texto.includes(termo))) return 'tipo2' as const;
  return 'tipo1' as const;
}

export type CriarPacienteBody = z.output<typeof CriarPacienteBodySchema>;
export type CriarPacienteInput = z.input<typeof CriarPacienteBodySchema>;
export type AtualizarPacienteBody = z.output<typeof AtualizarPacienteBodySchema>;
export type Paciente = z.infer<typeof PacienteSchema>;
export type SolicitarFotoPacienteBody = z.infer<typeof SolicitarFotoPacienteBodySchema>;
export type ConfirmarFotoPacienteBody = z.infer<typeof ConfirmarFotoPacienteBodySchema>;
export type FotoPacienteUploadTicket = z.infer<typeof FotoPacienteUploadTicketSchema>;
export type CriarMedicaoPacienteBody = z.infer<typeof CriarMedicaoPacienteBodySchema>;
export type MedicaoPaciente = z.infer<typeof MedicaoPacienteSchema>;
export type TipoProntuario = z.infer<typeof TipoProntuarioSchema>;
export type SolicitarTransferenciaPacienteBody = z.infer<
  typeof SolicitarTransferenciaPacienteBodySchema
>;
export type TransferenciaPaciente = z.infer<typeof TransferenciaPacienteSchema>;
