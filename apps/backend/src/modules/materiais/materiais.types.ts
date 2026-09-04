import type {
  AtualizarMaterialBody,
  AlertaMaterial,
  ConsumirMaterialBody,
  ConfirmarFotoMaterialBody,
  CriarMaterialBody,
  Material,
  RelatorioMateriais,
  SolicitarFotoMaterialBody,
  Usuario,
} from '@quero-cuidar/shared';

export interface MateriaisServiceContract {
  criar: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    input: CriarMaterialBody,
  ) => Promise<Material>;
  listar: (usuario: Usuario, accessToken: string, pacienteId: string) => Promise<Material[]>;
  atualizar: (
    usuario: Usuario,
    accessToken: string,
    materialId: string,
    input: AtualizarMaterialBody,
  ) => Promise<Material>;
  excluir: (usuario: Usuario, accessToken: string, materialId: string) => Promise<void>;
  consumir: (
    usuario: Usuario,
    accessToken: string,
    materialId: string,
    input: ConsumirMaterialBody,
  ) => Promise<{ id: string }>;
  relatorio: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
    mes?: string,
  ) => Promise<RelatorioMateriais>;
  listarAlertas: (
    usuario: Usuario,
    accessToken: string,
    pacienteId: string,
  ) => Promise<AlertaMaterial[]>;
  solicitarUploadFoto: (
    usuario: Usuario,
    accessToken: string,
    materialId: string,
    input: SolicitarFotoMaterialBody,
  ) => Promise<{ bucket: 'fotos-materiais'; path: string; token: string }>;
  confirmarFoto: (
    usuario: Usuario,
    accessToken: string,
    materialId: string,
    input: ConfirmarFotoMaterialBody,
  ) => Promise<Material>;
  removerFoto: (usuario: Usuario, accessToken: string, materialId: string) => Promise<Material>;
}
