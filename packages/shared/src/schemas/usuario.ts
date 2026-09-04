import { z } from 'zod';

export const TipoUsuarioSchema = z.enum([
  'familia',
  'cuidador',
  'tecnico',
  'enfermeiro',
  'assistente',
  'gestor_escala',
  'empresa',
  'admin',
]);

export const UsuarioSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  tipo: TipoUsuarioSchema,
  perfilCompleto: z.boolean(),
  emailVerificado: z.boolean(),
  mfaAtivo: z.boolean(),
});

export type TipoUsuario = z.infer<typeof TipoUsuarioSchema>;
export type Usuario = z.infer<typeof UsuarioSchema>;
