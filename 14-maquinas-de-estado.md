# 14 — Máquinas de estado

> Estados e transições oficiais das entidades principais. O backend deve validar todas as transições.

---

## 1. Plantão

```text
vago
  ├─ convite_enviado
  │   ├─ interesse_manifestado
  │   │   ├─ agendado
  │   │   └─ expirado
  │   ├─ em_negociacao
  │   │   ├─ agendado
  │   │   └─ sem_acordo
  │   ├─ recusado
  │   └─ expirado
  └─ cancelado

agendado
  ├─ em_andamento
  └─ cancelado

em_andamento
  └─ finalizado
```

Regras:

- `interesse_manifestado` não agenda plantão.
- `vago`, `convite_enviado`, `interesse_manifestado` e `em_negociacao` mudam para `expirado`
  quando o horário de início chega sem confirmação.
- `agendado` exige profissional selecionado/confirmado.
- `em_andamento` exige check-in válido.
- `finalizado` exige check-out e prontuário finalizado.
- `finalizado` não volta para `agendado` sem fluxo administrativo explícito e auditado.
- Reagendar não muda o estado `agendado`; apenas o período é alterado depois do aceite profissional.

---

## 2. Interesse de plantão

```text
manifestado
  ├─ selecionado
  ├─ nao_selecionado
  └─ cancelado
```

Regras:

- Um profissional só pode ter um interesse por plantão.
- Vários profissionais podem manifestar interesse na mesma demanda.
- Apenas um interesse pode ser `selecionado` para confirmar o plantão.

---

## 3. Convite de plantão

```text
enviado
  ├─ visualizado
  │   ├─ aceito
  │   ├─ recusado
  │   └─ expirado
  ├─ aceito
  ├─ recusado
  └─ expirado
```

Regras:

- Convite é estado operacional, notificação é apenas canal de comunicação.
- Convite expirado não pode ser aceito sem reemissão.

---

## 4. Solicitação de reagendamento

```text
pendente
  ├─ aceita
  ├─ recusada
  └─ expirada
```

Regras:

- Somente a família titular propõe e somente o profissional confirmado responde.
- Existe no máximo uma solicitação `pendente` por plantão.
- Enquanto pendente ou recusada, horário e valor originais permanecem inalterados.
- O aceite mantém duração e valor e repete a verificação atômica de conflito de agenda.
- A solicitação pendente expira quando o plantão deixa o estado `agendado`.

---

## 5. Série recorrente de plantões

```text
pendente
  ├─ ativa
  ├─ recusada
  └─ expirada
```

Regras:

- A série nasce de um plantão futuro `agendado`, com 2 a 12 ocorrências e intervalo de 7, 14 ou 28
  dias.
- A família propõe; somente o profissional confirmado aceita ou recusa.
- `pendente` ainda possui apenas o plantão base.
- O aceite valida todas as datas atomicamente; qualquer conflito impede a série inteira.
- `ativa` possui ocorrências numeradas, cada uma com ciclo, pagamento e cancelamento próprios.
- A proposta pendente expira quando o plantão base deixa `agendado`.

---

## 6. Transferência de cuidado do paciente

```text
pendente
  ├─ aceita
  ├─ recusada
  ├─ cancelada
  └─ expirada
```

Regras:

- Somente a família dona solicita; somente o destino aceita ou recusa; somente a origem cancela.
- `pendente` expira após 7 dias e existe no máximo uma por paciente.
- `aceita` exige revalidação atômica de ownership, ausência de plantão operacional e de fotos.
- Cadastro, medições e materiais acompanham o paciente; atendimentos anteriores permanecem com a
  origem como histórico contratual.

---

## 7. Solicitação de check-in excepcional

```text
pendente
  ├─ aprovada
  ├─ recusada
  └─ expirada
```

Regras:

- `aprovada` registra check-in e muda plantão para `em_andamento`.
- `recusada` mantém check-in bloqueado.
- Aos 15 minutos em `pendente`, a família recebe um único lembrete.
- Aos 30 minutos, qualquer resposta é bloqueada pelo relógio do banco e o worker muda o estado para
  `expirada` de forma idempotente.
- `expirada` mantém o plantão sem início até uma nova solicitação válida.

---

## 8. Prontuário

```text
rascunho
  └─ finalizado
```

Regras:

- `rascunho` só existe durante plantão ativo.
- `finalizado` não é editável sem fluxo auditado.
- Check-out exige prontuário pronto/finalizado conforme regra do módulo.

---

## 9. Pagamento

```text
pendente
  ├─ confirmado
  │   ├─ em_contestacao
  │   │   ├─ liberado
  │   │   └─ contestado
  │   └─ estornado
  ├─ vencido
  └─ cancelado
```

Regras:

- Liberação exige check-in, check-out, prontuário e fim do período de contestação.
- Webhooks devem ser idempotentes.

---

Versão: 1.4 | Atualizado em: 2026-07-27
