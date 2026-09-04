# Módulo 06 — Check-in / Check-out + prontuário mínimo

> Status: 🟡 Em validação — fluxo automatizado completo aprovado; câmera/GPS reais pendentes
> Última atualização: 2026-07-29

---

## 1. Objetivo

Validar presença física do profissional com foto ao vivo e geolocalização, abrir o prontuário mínimo após check-in e impedir finalização sem check-out e prontuário preenchido.

---

## 2. Regras de negócio aplicáveis

Ver [02-regras-de-negocio.md §5 — Check-in e Check-out](../02-regras-de-negocio.md#check-in-obrigatório).

- Foto ao vivo obrigatória.
- Geolocalização validada no backend em raio de 100 m.
- Check-in permitido na janela inicial de 15 minutos antes até 30 minutos depois do início.
- Check-out permitido na janela inicial de 15 minutos antes até 30 minutos depois do término.
- Fora da janela, o profissional solicita check-in/check-out excepcional.
- Família aprova ou recusa solicitação excepcional.
- A solicitação excepcional lembra a família após 15 minutos e expira exatamente após 30 minutos.
- Check-in válido muda plantão para `em_andamento` e libera prontuário.
- Check-out bloqueado sem prontuário mínimo preenchido.

---

## 3. Modelo de dados

```sql
CREATE TABLE eventos_presenca (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plantao_id UUID NOT NULL REFERENCES plantoes(id),
  profissional_id UUID NOT NULL REFERENCES usuarios(id),
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('checkin','checkout','checkin_excepcional')),
  foto_url TEXT NOT NULL,
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  distancia_metros NUMERIC(7,2),
  registrado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  aprovado_por_familia_id UUID REFERENCES usuarios(id),
  motivo_excepcional TEXT,
  dispositivo_info JSONB,
  UNIQUE(plantao_id, tipo)
);

CREATE TABLE solicitacoes_checkin_excepcional (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plantao_id UUID NOT NULL REFERENCES plantoes(id),
  profissional_id UUID NOT NULL REFERENCES usuarios(id),
  tipo VARCHAR(10) NOT NULL CHECK (tipo IN ('checkin','checkout')),
  motivo TEXT NOT NULL,
  foto_url TEXT,
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  distancia_metros NUMERIC(8,2) NOT NULL,
  assinatura_hash TEXT,
  status VARCHAR(20) NOT NULL CHECK (status IN ('pendente','aprovada','recusada','expirada')),
  solicitado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  lembrete_em TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '15 minutes',
  expira_em TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '30 minutes',
  lembrete_enviado_em TIMESTAMPTZ,
  respondido_em TIMESTAMPTZ,
  respondido_por UUID REFERENCES usuarios(id)
);
```

A implementação também cria `prontuarios_minimos` e `auditoria_presenca`. O primeiro mantém a
descrição do cuidado, as intercorrências, a confirmação das tarefas e somente o hash da assinatura
por PIN. O segundo registra as transições sensíveis sem copiar foto ou coordenadas brutas para os
logs da aplicação.

---

## 4. Endpoints REST

| Método | Rota                                         | Descrição                                 |
| ------ | -------------------------------------------- | ----------------------------------------- |
| POST   | `/api/v1/plantoes/:id/checkin`               | Registra check-in                         |
| POST   | `/api/v1/plantoes/:id/checkout`              | Registra check-out                        |
| POST   | `/api/v1/plantoes/:id/presenca/upload`       | Gera upload assinado para foto privada    |
| POST   | `/api/v1/plantoes/:id/checkin-excepcional`   | Solicita check-in excepcional             |
| POST   | `/api/v1/plantoes/:id/checkout-excepcional`  | Solicita check-out excepcional            |
| POST   | `/api/v1/solicitacoes-presenca/:id/aprovar`  | Família aprova exceção                    |
| POST   | `/api/v1/solicitacoes-presenca/:id/recusar`  | Família recusa exceção                    |
| GET    | `/api/v1/plantoes/:id/eventos-presenca`      | Lista check-in e check-out                |
| GET    | `/api/v1/plantoes/:id/solicitacoes-presenca` | Lista solicitações do plantão             |
| GET    | `/api/v1/plantoes/:id/prontuario-minimo`     | Consulta prontuário mínimo                |
| PUT    | `/api/v1/plantoes/:id/prontuario-minimo`     | Atualiza prontuário durante plantão ativo |

---

## 5. Telas e componentes

| Rota                                 | Página                               |
| ------------------------------------ | ------------------------------------ |
| `/plantoes/:id/checkin`              | `PaginaCheckin`                      |
| `/plantoes/:id/checkout`             | `PaginaCheckout`                     |
| `/plantoes/:id/checkin-excepcional`  | `PaginaSolicitarCheckinExcepcional`  |
| `/plantoes/:id/checkout-excepcional` | `PaginaSolicitarCheckoutExcepcional` |
| `/plantoes/:id/prontuario`           | `ProntuarioMinimoPage`               |

Componentes:

- `CapturaFotoAoVivo`.
- `MapaCheckin`.
- `FormularioMotivoExcepcional`.
- `CardSolicitacaoExcepcional`.

---

## 6. Casos de uso

### Caso 1: Check-in válido

1. Profissional abre check-in dentro da janela.
2. Captura foto e GPS.
3. Backend valida status, horário e raio.
4. Plantão muda para `em_andamento`.
5. Prontuário mínimo é liberado.

### Caso 2: Check-in fora da janela

1. Profissional tenta check-in fora da janela.
2. Sistema bloqueia check-in imediato.
3. Profissional informa motivo e envia solicitação.
4. Família recebe notificação e pode aprovar ou recusar durante 30 minutos.
5. Aos 15 minutos, o worker envia um único lembrete se a solicitação continuar pendente.
6. Aos 30 minutos, o banco bloqueia qualquer resposta e o worker marca a solicitação como
   `expirada`; somente aprovação anterior ao prazo libera check-in e prontuário.

### Caso 3: Check-out sem prontuário

1. Profissional tenta check-out sem prontuário mínimo.
2. Backend retorna `PRONTUARIO_PENDENTE`.
3. Frontend direciona para prontuário.

---

## 7. Testes

- Unit: cálculo de Haversine e janela temporal.
- Integração: check-in válido, fora do raio, fora da janela e excepcional aprovado/recusado.
- Integração: prontuário bloqueado antes do check-in e após check-out.
- E2E: plantão agendado → check-in → prontuário mínimo → check-out.

Implementado e revalidado em 2026-07-27:

- testes unitários de Haversine e das duas janelas temporais;
- testes de contrato HTTP para check-in, check-out, exceção, resposta familiar e prontuário;
- testes dos schemas compartilhados para coordenadas, motivo e PIN;
- teste de interface para liberação contextual de check-in, prontuário e check-out;
- suíte completa com 263 testes passando (54 shared, 137 backend e 72 frontend), além de lint,
  typecheck e build;
- `db lint --local` sem erros de schema;
- smoke reproduzível no Supabase local validando upload privado, check-in, prontuário completo,
  check-out, leitura familiar e recusa de solicitação excepcional; os dados temporários são
  removidos ao final;
- validação transacional com rollback confirmou que evento, prontuário e estado do plantão são
  atualizados atomicamente.
- serviços de rota migrados de `service_role` para o JWT real do usuário;
- RPCs autenticadas derivam o ator de `auth.uid()` e repetem no banco as validações de vínculo,
  janela, raio de 100 m, pasta da foto e existência do objeto no Storage;
- a consulta profissional recebe somente os dados mínimos do plantão e as coordenadas necessárias,
  sem liberar leitura ampla do cadastro do paciente;
- criação e resposta de exceções persistem solicitação, auditoria, notificação e efeitos do plantão
  na mesma transação.
- prazo de resposta calculado no banco: lembrete único aos 15 minutos, expiração aos 30 e rotina
  interna idempotente executada pelo worker a cada 5 minutos;
- a RPC de resposta usa `clock_timestamp()` do banco e ignora o horário legado recebido do cliente,
  impedindo retrodatação; o smoke cobre autorização, repetição, expiração e resposta tardia;
- painel familiar mostra o horário-limite, o envio do lembrete e o estado expirado sem ações de
  aprovação ou recusa.
- Playwright móvel em 412 px percorre check-in e check-out normais com câmera/geolocalização
  simuladas, fotos privadas reais, raio e janelas revalidados pelo backend, PIN armazenado somente
  como hash e confirmação dos dois eventos persistidos.
- Playwright móvel em 412 px também tenta o check-in fora da janela e valida as duas respostas
  familiares: a aprovação persiste `checkin_excepcional` e inicia o plantão; a recusa não cria
  evento e mantém o plantão agendado.

O E2E com câmera e GPS reais permanece como validação manual da pessoa dona do produto, pois exige
um plantão agendado e permissões do dispositivo.

---

## 8. Decisões técnicas

| Decisão                                             | Por quê                                                                |
| --------------------------------------------------- | ---------------------------------------------------------------------- |
| `eventos_presenca` em vez de `checkins_plantao`     | Permite check-in, check-out e exceções sem conflitar por `plantao_id`  |
| Validação no backend e na RPC                       | Geolocalização e janela não podem depender do frontend                 |
| Exceção em tabela própria                           | Auditoria mais limpa                                                   |
| Uma tabela de solicitação para check-in e check-out | Mantém o fluxo de aprovação consistente                                |
| PIN armazenado com `scrypt` + salt                  | A assinatura nunca é persistida em texto puro                          |
| Foto em bucket privado `checkins`                   | Evidência sensível não recebe URL pública                              |
| RPCs transacionais no check-in e check-out          | Evento, plantão, prontuário e auditoria mudam juntos ou são revertidos |
| Relógio do banco para respostas excepcionais        | O cliente não consegue contornar o prazo retrodatando a resposta       |
| Worker de 5 min com bloqueio exato no banco         | Processamento tolera atraso sem aceitar resposta após o minuto 30      |

---

## 9. Pendências

- [x] Timeout exato: lembrete aos 15 minutos e expiração aos 30 minutos.
- [ ] Face match com foto do perfil.
- [ ] Detecção de foto-de-foto.
- [ ] Validar o fluxo completo em dispositivo real com câmera e GPS.

---

## 10. Como validar manualmente

1. Tenha um plantão `agendado` para o profissional logado.
2. Dentro da janela, faça check-in com câmera e localização.
3. Confirme que o plantão muda para `em_andamento` e o prontuário aparece.
4. Tente check-out sem prontuário e confirme bloqueio.
5. Simule check-in fora da janela e envie solicitação excepcional.
6. Como família, confira o horário-limite e aprove para confirmar a liberação.
7. Em outra solicitação, execute o worker após 15 minutos e confirme um único lembrete.
8. Execute-o após 30 minutos e confirme que o estado muda para `expirada` e as ações desaparecem.

---

## 11. Links úteis

- [Regras §5 - Check-in](../02-regras-de-negocio.md#check-in-obrigatório)
- [Geolocalização](../12-integracoes-externas.md#5-geolocalização)
- [Máquinas de estado](../14-maquinas-de-estado.md)

---

Versão: 1.6 | Última atualização: 2026-07-29
