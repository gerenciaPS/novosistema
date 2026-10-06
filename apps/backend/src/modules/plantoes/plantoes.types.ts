import type {
  CriarPlantaoBody,
  DesistirPlantaoBody,
  InteressePlantao,
  ManifestarInteressePlantaoBody,
  NegociacaoPlantao,
  NegociarPlantaoBody,
  Plantao,
  ReagendamentoPlantao,
  ReagendarPlantaoBody,
  SeriePlantao,
  SolicitarRecorrenciaPlantaoBody,
  Usuario,
} from '@quero-cuidar/shared';

export interface PlantoesServiceContract {
  criar: (usuario: Usuario, accessToken: string, input: CriarPlantaoBody) => Promise<Plantao>;
  listar: (usuario: Usuario, accessToken: string) => Promise<Plantao[]>;
  buscar: (usuario: Usuario, accessToken: string, plantaoId: string) => Promise<Plantao>;
  cancelar: (usuario: Usuario, accessToken: string, plantaoId: string) => Promise<Plantao>;
  desistir: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: DesistirPlantaoBody,
  ) => Promise<Plantao>;
  convidar: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    profissionalId: string,
  ) => Promise<Plantao>;
  manifestarInteresse: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: ManifestarInteressePlantaoBody,
  ) => Promise<InteressePlantao>;
  listarInteressados: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
  ) => Promise<InteressePlantao[]>;
  selecionarProfissional: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    profissionalId: string,
  ) => Promise<Plantao>;
  aceitarConvite: (usuario: Usuario, accessToken: string, plantaoId: string) => Promise<Plantao>;
  recusarConvite: (usuario: Usuario, accessToken: string, plantaoId: string) => Promise<Plantao>;
  negociar: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: NegociarPlantaoBody,
  ) => Promise<NegociacaoPlantao>;
  listarNegociacoes: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
  ) => Promise<NegociacaoPlantao[]>;
  aceitarNegociacao: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    negociacaoId: string,
  ) => Promise<Plantao>;
  recusarNegociacao: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    negociacaoId: string,
  ) => Promise<Plantao>;
  aceitarRisco: (usuario: Usuario, accessToken: string, plantaoId: string) => Promise<Plantao>;
  solicitarReagendamento: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: ReagendarPlantaoBody,
  ) => Promise<ReagendamentoPlantao>;
  listarReagendamentos: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
  ) => Promise<ReagendamentoPlantao[]>;
  aceitarReagendamento: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    solicitacaoId: string,
  ) => Promise<Plantao>;
  recusarReagendamento: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    solicitacaoId: string,
  ) => Promise<Plantao>;
  solicitarRecorrencia: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    input: SolicitarRecorrenciaPlantaoBody,
  ) => Promise<SeriePlantao>;
  buscarRecorrencia: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
  ) => Promise<SeriePlantao | null>;
  aceitarRecorrencia: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    serieId: string,
  ) => Promise<SeriePlantao>;
  recusarRecorrencia: (
    usuario: Usuario,
    accessToken: string,
    plantaoId: string,
    serieId: string,
  ) => Promise<SeriePlantao>;
}
