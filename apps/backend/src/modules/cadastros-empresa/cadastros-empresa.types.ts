import type {
  ClienteAssistidoEmpresa,
  ClienteAssistidoEmpresaInput,
  FamiliaEmpresa,
  FamiliaEmpresaInput,
  ListarCadastrosEmpresaQuery,
  Usuario,
} from '@quero-cuidar/shared';

export interface CadastrosEmpresaServiceContract {
  listarFamilias(
    usuario: Usuario,
    accessToken: string,
    query: ListarCadastrosEmpresaQuery,
  ): Promise<FamiliaEmpresa[]>;
  salvarFamilia(
    usuario: Usuario,
    accessToken: string,
    id: string | null,
    input: FamiliaEmpresaInput,
  ): Promise<FamiliaEmpresa>;
  listarClientes(
    usuario: Usuario,
    accessToken: string,
    query: ListarCadastrosEmpresaQuery,
  ): Promise<ClienteAssistidoEmpresa[]>;
  salvarCliente(
    usuario: Usuario,
    accessToken: string,
    id: string | null,
    input: ClienteAssistidoEmpresaInput,
  ): Promise<ClienteAssistidoEmpresa>;
}
