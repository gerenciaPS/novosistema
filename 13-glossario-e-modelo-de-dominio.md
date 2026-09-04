# 13 — Glossário e modelo de domínio

> Definições oficiais dos conceitos do sistema. Use estes nomes em documentação, banco, backend, frontend e conversas com a pessoa dona do produto.

---

## 1. Conceitos principais

| Termo | Definição | Observações |
|---|---|---|
| Família | Contratante do cuidado domiciliar. | Decide qual profissional será contratado. |
| Paciente / Cliente assistido | Pessoa que recebe o cuidado. | É a mesma entidade no sistema. |
| Profissional | Prestador autônomo de cuidado ou assistência. | Cuidador, técnico, enfermeiro ou profissional assistente. |
| Empresa | Organização de home care ou similar. | Perfil futuro/expandido. |
| Plantão | Demanda criada pela família para cuidado em data, horário e paciente específicos. | Objeto central do marketplace. |
| Convite direto | Solicitação enviada a um profissional específico. | Pode gerar aceite/recusa daquele profissional. |
| Demanda aberta | Solicitação enviada a múltiplos profissionais elegíveis. | Gera manifestações de interesse. |
| Manifestação de interesse | Profissional informa que deseja o plantão. | Não significa aceite nem contratação. |
| Seleção pela família | Família escolhe um profissional entre interessados. | Só esta ação pode confirmar o profissional em demanda aberta. |
| Convite oficial | Confirmação enviada ao profissional escolhido. | Pode exigir aceite final, conforme fluxo. |
| Aceite | Confirmação explícita das partes. | Diferente de interesse. |
| Negociação | Fluxo de ajuste de valor iniciado pela família. | Máximo de 3 rodadas no MVP. |
| Check-in | Registro de início presencial do plantão. | Exige janela válida, geolocalização e foto ao vivo. |
| Check-in excepcional | Check-in fora da janela normal mediante autorização da família. | Deve registrar motivo e auditoria. |
| Check-out | Registro de encerramento do plantão. | Exige prontuário preenchido/finalizado. |
| Prontuário | Registro estruturado do cuidado prestado no plantão. | Só fica editável durante plantão ativo. |
| Pagamento | Cobrança e repasse vinculados ao plantão. | Liberação depende de check-in, check-out, prontuário e contestação. |
| Score Presença | Indicador de reputação do profissional. | Calculado por avaliações, conclusão, resposta e consistência. |
| Selo Presença | Nível de reputação: bronze, prata ou ouro. | Derivado do score e critérios mínimos. |

---

## 2. Status oficiais de plantão

Use valores em português, sem acento e em `snake_case`:

| Status | Significado |
|---|---|
| `vago` | Demanda criada, sem profissional confirmado. |
| `convite_enviado` | Convite enviado a um ou mais profissionais. |
| `interesse_manifestado` | Pelo menos um profissional demonstrou interesse. |
| `em_negociacao` | Valor está em negociação. |
| `agendado` | Profissional confirmado para o plantão. |
| `em_andamento` | Check-in realizado; plantão ativo. |
| `finalizado` | Check-out e prontuário concluídos. |
| `cancelado` | Plantão cancelado. |
| `recusado` | Convite recusado. |
| `expirado` | Convite/demanda perdeu validade. |
| `sem_acordo` | Negociação terminou sem acordo. |

---

## 3. Relações essenciais

- Família tem muitos pacientes.
- Família cria muitos plantões.
- Plantão pertence a um paciente.
- Plantão pode nascer sem profissional em demanda aberta.
- Plantão recebe muitos convites.
- Plantão recebe muitas manifestações de interesse.
- Plantão só recebe `profissional_id` quando a família seleciona um profissional ou quando convite direto é aceito.
- Profissional só acessa paciente/prontuário quando vinculado ao plantão e dentro da permissão.
- Pagamento pertence a um plantão.
- Avaliação pertence a um plantão e a um par avaliador/avaliado.

---

Versão: 1.0 | Criado em: 2026-07-09
