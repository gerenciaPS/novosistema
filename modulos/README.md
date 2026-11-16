# Pasta `modulos/`

Esta pasta contém **uma documentação por módulo do MVP**, na ordem em que devem ser implementados.

## Estado dos módulos

| #   | Módulo                                                                 | Status                  |
| --- | ---------------------------------------------------------------------- | ----------------------- |
| 0   | [Fundação](./00-fundacao.md)                                           | 🟢 Pronto               |
| 1   | [Autenticação](./01-autenticacao.md)                                   | 🟡 Em validação         |
| 2   | [Cadastros / Perfis](./02-cadastros-perfis.md)                         | 🟡 Em validação         |
| 3   | [Pacientes](./03-pacientes.md)                                         | 🟡 Em validação         |
| 4   | [Busca de profissionais](./04-busca-profissionais.md)                  | 🟡 Em validação         |
| 5   | [Plantões + notificações básicas](./05-plantoes.md)                    | 🟡 Em validação         |
| 6   | [Check-in / Check-out + prontuário mínimo](./06-checkin-checkout.md)   | 🟡 Em validação         |
| 7   | [Prontuário completo](./07-prontuario.md)                              | 🟡 Em validação         |
| 8   | [Pagamentos (Asaas)](./08-pagamentos.md)                               | 🟡 Em validação         |
| 9   | [Financeiro](./09-financeiro.md)                                       | 🟡 Em validação         |
| 10  | [Avaliações, Score, Selo](./10-avaliacoes-score-selo.md)               | 🟡 Em validação         |
| 11  | [Materiais](./11-materiais.md)                                         | 🟡 Em validação         |
| 12  | [Notificações avançadas](./12-notificacoes.md)                         | 🟡 Em validação         |
| 13  | [Central de Gestão da Assistência](./13-central-gestao-assistencia.md) | 🟡 Em desenvolvimento   |
| 14  | [Gestão de Escala Mensal por Casa](./14-gestao-escala-mensal.md)       | 🟡 Em homologação local |
| 15  | [Admissão de Profissionais da Empresa](./15-admissao-profissionais-empresa.md) | 🟡 Em homologação local |
| 16  | [Cadastros operacionais da empresa](./16-cadastros-operacionais-empresa.md) | 🟡 Em homologação local |

## Como usar

- Cada arquivo já vem pré-preenchido com o que sabemos sobre o módulo (regras de negócio aplicáveis, modelo de dados, endpoints previstos).
- A LLM **refina** durante a implementação e **fecha** o arquivo no fim do módulo, seguindo o template em [`../11-como-documentar-cada-modulo.md`](../11-como-documentar-cada-modulo.md).
- Atualize a coluna "Status" deste README à medida que avança (🔴 não iniciado → 🟡 em desenvolvimento → 🟢 pronto).

## Legenda dos status

- 🔴 **Não iniciado** — nem migração foi criada.
- 🟡 **Em desenvolvimento** — algo está sendo construído; estado parcial.
- 🟢 **Pronto** — implementado, testado, doc completa, validado pela pessoa dona do produto.

---

Versão: 1.4 | Última atualização: 2026-07-30
