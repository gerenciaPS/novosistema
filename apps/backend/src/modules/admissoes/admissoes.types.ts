import type {
  ConfirmarUploadEntrevistaBodySchema,
  EntrevistaAdmissaoDetalhe,
  EntrevistadorAdmissao,
  ListarProfissionaisEmpresaQuery,
  ProfissionalEmpresaResumo,
  SalvarEntrevistaAdmissaoBody,
  TipoAnexoEntrevista,
  Usuario,
} from '@quero-cuidar/shared';
import type { z } from 'zod';

export type ConfirmarUploadEntrevistaBody = z.infer<typeof ConfirmarUploadEntrevistaBodySchema>;

export interface AdmissoesServiceContract {
  verificarAcesso: (usuario: Usuario, accessToken: string) => Promise<{ permitido: true }>;
  listarEntrevistadores: (
    usuario: Usuario,
    accessToken: string,
  ) => Promise<EntrevistadorAdmissao[]>;
  listarProfissionais: (
    usuario: Usuario,
    accessToken: string,
    query: ListarProfissionaisEmpresaQuery,
  ) => Promise<ProfissionalEmpresaResumo[]>;
  obterEntrevista: (
    usuario: Usuario,
    accessToken: string,
    entrevistaId: string,
  ) => Promise<EntrevistaAdmissaoDetalhe>;
  salvarEntrevista: (
    usuario: Usuario,
    accessToken: string,
    entrevistaId: string | null,
    input: SalvarEntrevistaAdmissaoBody,
    finalizar: boolean,
  ) => Promise<{ id: string }>;
  solicitarUpload: (
    usuario: Usuario,
    accessToken: string,
    entrevistaId: string,
    input: { tipo: TipoAnexoEntrevista; mimeType: string; tamanhoBytes: number },
  ) => Promise<{ path: string; token: string }>;
  confirmarUpload: (
    usuario: Usuario,
    accessToken: string,
    entrevistaId: string,
    input: ConfirmarUploadEntrevistaBody,
  ) => Promise<{ id: string }>;
}
