import type {
  InteressePlantao,
  NegociacaoPlantao,
  Plantao,
  ReagendamentoPlantao,
  Usuario,
} from '@quero-cuidar/shared';

export const familia: Usuario = {
  id: 'd7d7308f-29b6-4c7a-8f76-60f63f17dc71',
  email: 'familia@example.com',
  tipo: 'familia',
  perfilCompleto: true,
  emailVerificado: true,
  mfaAtivo: false,
};

export const profissionalId = '5d6751cb-0c2f-4de4-a08d-8329d4743813';
export const plantaoId = 'd4858cf2-9620-43dd-b7d8-e5b572d353f0';

export const plantao: Plantao = {
  id: plantaoId,
  familiaId: familia.id,
  pacienteId: '690a5dde-a2b4-4cdd-af2e-7e0cd4e4a816',
  profissionalId: null,
  tipoSolicitacao: 'demanda_aberta',
  modoEscala: 'livre',
  status: 'vago',
  inicio: '2026-07-20T08:00:00.000-03:00',
  fim: '2026-07-20T18:00:00.000-03:00',
  duracaoHoras: 10,
  valorBruto: 600,
  taxaPlataforma: 90,
  taxaSelo: 'sem_selo',
  taxaPercentual: 0.15,
  taxaPolitica: 'selo_versionada',
  valorLiquido: 510,
  alertaTrabalhista: false,
  aceiteRiscoId: null,
  pacienteNome: 'Maria de Souza',
  profissionalNome: null,
  criadoEm: '2026-07-16T12:00:00.000Z',
  atualizadoEm: '2026-07-16T12:00:00.000Z',
};

export const interesse: InteressePlantao = {
  id: '1e3112c5-3cb1-4994-a10f-79e7a6d7608a',
  plantaoId,
  profissionalId,
  profissionalNome: 'Marina Oliveira',
  status: 'manifestado',
  mensagem: 'Tenho disponibilidade.',
  manifestadoEm: '2026-07-16T12:00:00.000Z',
  respondidoEm: null,
};

export const negociacao: NegociacaoPlantao = {
  id: 'a4b572c0-c5cd-4e6a-b89e-05b60601140c',
  plantaoId,
  rodada: 1,
  proponente: 'familia',
  valorProposto: 550,
  observacoes: '',
  status: 'contraproposta',
  criadoEm: '2026-07-16T12:00:00.000Z',
};

export const reagendamento: ReagendamentoPlantao = {
  id: '390e1c84-f58d-4d2a-ac7c-b18e0ef99555',
  plantaoId,
  solicitadoPor: familia.id,
  inicioProposto: '2026-08-20T08:00:00.000-03:00',
  fimProposto: '2026-08-20T18:00:00.000-03:00',
  status: 'pendente',
  respondidoPor: null,
  criadoEm: '2026-07-27T18:00:00.000Z',
  respondidoEm: null,
};
