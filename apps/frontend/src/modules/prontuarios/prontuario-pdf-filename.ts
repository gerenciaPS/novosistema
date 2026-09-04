import type { ProntuarioCompleto } from '@quero-cuidar/shared';

export function nomeArquivoProntuarioPdf(prontuario: ProntuarioCompleto) {
  const paciente = (prontuario.pacienteNome ?? 'cliente-assistido')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);
  const data = prontuario.criadoEm.slice(0, 10);
  return `prontuario-${paciente || 'cliente-assistido'}-${data}.pdf`;
}
