import type { ProntuarioCompleto } from '@quero-cuidar/shared';

import type { SecaoProntuarioPdf } from './prontuario-pdf';

function valorOuNaoInformado(value: string | undefined) {
  return value?.trim() || 'Não informado';
}

export function montarSecaoTemplateProntuarioPdf(
  prontuario: ProntuarioCompleto,
): SecaoProntuarioPdf | null {
  if (!prontuario.template) return null;

  return {
    titulo: `Template familiar - ${prontuario.template.nome}`,
    campos: [
      {
        rotulo: 'Orientações ao profissional',
        valor: valorOuNaoInformado(prontuario.template.orientacoesProfissional),
      },
      {
        rotulo: 'Atividades sugeridas',
        valor: prontuario.template.atividadesSugeridas.join(', ') || 'Não informado',
      },
      ...prontuario.template.camposAdicionais.map((campo) => ({
        rotulo: `${campo.rotulo}${campo.obrigatorio ? ' (obrigatório)' : ''}`,
        valor: valorOuNaoInformado(prontuario.respostasTemplate?.[campo.id]),
      })),
    ],
  };
}
