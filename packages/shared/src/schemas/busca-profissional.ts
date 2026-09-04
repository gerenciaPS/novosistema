import { z } from 'zod';

import {
  CategoriaAtuacaoProfissionalSchema,
  DiaSemanaSchema,
  ProfissaoAssistenteSchema,
} from './perfil-profissional';

const BooleanQuerySchema = z.preprocess(
  (value) => (value === 'true' ? true : value === 'false' ? false : value),
  z.boolean(),
);

export const OrdenacaoBuscaProfissionalSchema = z.enum(['score', 'distancia', 'valor']);

export const BuscaProfissionaisQuerySchema = z
  .object({
    pacienteId: z.string().uuid(),
    termo: z.string().trim().min(2).max(100).optional(),
    tipo: z.enum(['cuidador', 'tecnico', 'enfermeiro', 'assistente']).optional(),
    distanciaMaxKm: z.coerce.number().positive().max(200).default(50),
    valorMin: z.coerce.number().min(0).optional(),
    valorMax: z.coerce.number().positive().optional(),
    notaMin: z.coerce.number().min(0).max(5).optional(),
    selo: z.enum(['bronze', 'prata', 'ouro']).optional(),
    experiencia: z.string().trim().min(2).max(100).optional(),
    apenasFavoritos: BooleanQuerySchema.default(false),
    apenasPlantoes: BooleanQuerySchema.default(false),
    apenasDisponiveis: BooleanQuerySchema.default(false),
    disponibilidadeEm: z.string().datetime({ offset: true }).optional(),
    disponibilidadeAte: z.string().datetime({ offset: true }).optional(),
    ordenarPor: OrdenacaoBuscaProfissionalSchema.default('score'),
    pagina: z.coerce.number().int().positive().default(1),
    tamanhoPagina: z.coerce.number().int().min(1).max(50).default(12),
  })
  .refine(
    (value) =>
      value.valorMin === undefined ||
      value.valorMax === undefined ||
      value.valorMin <= value.valorMax,
    { message: 'O valor minimo deve ser menor que o valor maximo', path: ['valorMin'] },
  )
  .refine(
    (value) =>
      value.disponibilidadeAte === undefined ||
      (value.disponibilidadeEm !== undefined &&
        new Date(value.disponibilidadeAte) > new Date(value.disponibilidadeEm)),
    {
      message: 'O fim da disponibilidade deve ser posterior ao inicio',
      path: ['disponibilidadeAte'],
    },
  );

export const ProfissionalPublicoSchema = z.object({
  id: z.string().uuid(),
  usuarioId: z.string().uuid(),
  codigoPublico: z.string().regex(/^QC-[A-F0-9]{8}$/),
  tipo: z.enum(['cuidador', 'tecnico', 'enfermeiro', 'assistente']),
  categoriaAtuacao: CategoriaAtuacaoProfissionalSchema,
  profissao: z.string(),
  profissaoAssistente: ProfissaoAssistenteSchema.optional(),
  especialidade: z.string().nullable(),
  nomeCompleto: z.string(),
  cidade: z.string(),
  uf: z.string().length(2),
  formacao: z.string(),
  experienciaAnos: z.number().int().min(0),
  experienciaProfissional: z.string(),
  locaisTrabalho: z.array(z.string()),
  casosClinicos: z.array(z.string()),
  cursos: z.array(z.string()),
  especializacoes: z.array(z.string()),
  bio: z.string(),
  modoTrabalho: z.string(),
  valorHora: z.number().nullable(),
  valorPlantao: z.number().nullable(),
  raioAtuacaoKm: z.number().int().positive().nullable(),
  disponibilidade: z.array(
    z.object({
      dia: DiaSemanaSchema,
      inicio: z.string(),
      fim: z.string(),
    }),
  ),
  fotoUrl: z.string().nullable(),
  videoApresentacaoUrl: z.string().nullable(),
  score: z.number().min(0).max(5),
  selo: z.enum(['bronze', 'prata', 'ouro']).nullable(),
  totalPlantoes: z.number().int().min(0),
  participaPlantoes: z.boolean(),
});

export const ResultadoBuscaProfissionalSchema = z.object({
  profissional: ProfissionalPublicoSchema,
  distanciaKm: z.number().nullable(),
  disponivel: z.boolean(),
  motivoIndisponibilidade: z.enum(['fora_disponibilidade', 'conflito_agenda']).nullable(),
  favorito: z.boolean(),
});

export const PaginacaoBuscaSchema = z.object({
  pagina: z.number().int().positive(),
  tamanhoPagina: z.number().int().positive(),
  total: z.number().int().min(0),
  totalPaginas: z.number().int().min(0),
});

export const BuscaProfissionaisResponseSchema = z.object({
  data: z.array(ResultadoBuscaProfissionalSchema),
  paginacao: PaginacaoBuscaSchema,
});

export const ProfissionalIdParamSchema = z.object({ profissionalId: z.string().uuid() });

export type BuscaProfissionaisQuery = z.output<typeof BuscaProfissionaisQuerySchema>;
export type ProfissionalPublico = z.infer<typeof ProfissionalPublicoSchema>;
export type ResultadoBuscaProfissional = z.infer<typeof ResultadoBuscaProfissionalSchema>;
export type BuscaProfissionaisResponse = z.infer<typeof BuscaProfissionaisResponseSchema>;
