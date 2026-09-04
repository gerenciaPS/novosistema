import { z } from 'zod';

import { TipoUsuarioSchema } from './usuario';

export function normalizarCpf(value: string) {
  return value.replace(/\D/g, '');
}

export function cpfValido(value: string) {
  const cpf = normalizarCpf(value);
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;

  const calcularDigito = (length: number) => {
    const sum = cpf
      .slice(0, length)
      .split('')
      .reduce((total, digit, index) => total + Number(digit) * (length + 1 - index), 0);
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };

  return calcularDigito(9) === Number(cpf[9]) && calcularDigito(10) === Number(cpf[10]);
}

const TextoObrigatorioSchema = z
  .string()
  .trim()
  .min(2, 'Informe este campo')
  .max(150, 'O campo deve ter no maximo 150 caracteres');
const TelefoneSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .pipe(z.string().regex(/^\d{10,13}$/, 'Informe um telefone valido'));

export const CpfSchema = z
  .string()
  .transform(normalizarCpf)
  .pipe(z.string().refine(cpfValido, 'Informe um CPF valido'));

export const ComoFicouSabendoSchema = z.enum([
  'indicacao',
  'redes_sociais',
  'busca_internet',
  'profissional_saude',
  'outro',
]);

export const CepParamSchema = z.object({
  cep: z
    .string()
    .transform((value) => value.replace(/\D/g, ''))
    .pipe(z.string().regex(/^\d{8}$/)),
});

export const EnderecoCepSchema = z.object({
  cep: z.string().regex(/^\d{8}$/),
  logradouro: z.string(),
  bairro: z.string(),
  cidade: z.string(),
  uf: z.string().length(2),
});

export const SalvarPerfilFamiliaBodySchema = z.object({
  nomeCompleto: z.string().trim().min(5, 'Informe o nome completo').max(150),
  cpf: CpfSchema,
  rg: z.string().trim().min(5, 'Informe o RG').max(30),
  dataNascimento: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe uma data de nascimento valida')
    .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'Informe uma data valida'),
  telefone: TelefoneSchema,
  cep: z
    .string()
    .transform((value) => value.replace(/\D/g, ''))
    .pipe(z.string().regex(/^\d{8}$/, 'Informe um CEP valido')),
  logradouro: TextoObrigatorioSchema,
  numero: z.string().trim().min(1, 'Informe o numero').max(20),
  complemento: z.string().trim().max(100).optional().default(''),
  bairro: TextoObrigatorioSchema,
  cidade: TextoObrigatorioSchema,
  uf: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'Informe a UF'),
  nomePai: TextoObrigatorioSchema,
  nomeMae: TextoObrigatorioSchema,
  contatoEmergencia1Nome: TextoObrigatorioSchema,
  contatoEmergencia1Telefone: TelefoneSchema,
  contatoEmergencia2Nome: TextoObrigatorioSchema,
  contatoEmergencia2Telefone: TelefoneSchema,
  comoFicouSabendo: ComoFicouSabendoSchema,
});

export const PerfilFamiliaSchema = SalvarPerfilFamiliaBodySchema.extend({
  id: z.string().uuid(),
  usuarioId: z.string().uuid(),
});

export const PerfilStatusSchema = z.object({
  tipo: TipoUsuarioSchema,
  perfilCompleto: z.boolean(),
  proximaEtapa: z.enum(['perfil_familia', 'perfil_profissional', 'paciente', 'painel']),
});

export type SalvarPerfilFamiliaBody = z.infer<typeof SalvarPerfilFamiliaBodySchema>;
export type SalvarPerfilFamiliaInput = z.input<typeof SalvarPerfilFamiliaBodySchema>;
export type PerfilFamilia = z.infer<typeof PerfilFamiliaSchema>;
export type PerfilStatus = z.infer<typeof PerfilStatusSchema>;
export type EnderecoCep = z.infer<typeof EnderecoCepSchema>;
