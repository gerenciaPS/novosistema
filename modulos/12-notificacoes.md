# Módulo 12 — Notificações avançadas

> Status: 🟡 Pronto tecnicamente — validação da dona do produto e provedores externos pendente
> Última atualização: 2026-07-29

---

## 1. Objetivo

Completar notificações críticas, preferências, WhatsApp, reforços automáticos e acesso de equipe multidisciplinar. Notificações básicas de plantão entram no módulo 5.

---

## 2. Regras de negócio aplicáveis

Ver [02-regras-de-negocio.md §12](../02-regras-de-negocio.md#12-notificações).

- Eventos disparam notificações específicas por perfil.
- Canal preferencial configurável pelo usuário (default: push + email).
- Reenvio automático após 5 horas sem manifestação, quando ainda fizer sentido operacional.
- WhatsApp obrigatório para urgência < 12h quando `WHATSAPP_ENABLED=true`.
- Família pode cadastrar até **5 contatos externos** que recebem WhatsApp em eventos críticos (check-in, intercorrência).
- WhatsApp mantém outbox em modo **stub** por padrão e usa a Meta Cloud API quando a flag e as
  credenciais oficiais estão configuradas.
- Resumo diário por email é opt-in, usa o horário de Brasília e só é enviado quando há avisos não
  lidos ou plantões nas próximas 24 horas.
- O mesmo worker processa solicitações excepcionais de presença: lembrete único aos 15 minutos e
  expiração aos 30, sem expor a RPC administrativa a usuários autenticados.

---

## 3. Modelo de dados

```sql
CREATE TABLE notificacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo VARCHAR(50) NOT NULL,                    -- 'convite_plantao', 'checkin_realizado', etc.
  titulo VARCHAR(200) NOT NULL,
  mensagem TEXT NOT NULL,
  payload JSONB,                                -- contexto: plantao_id, paciente_id, etc.
  canal VARCHAR(20) NOT NULL CHECK (canal IN ('push','email','whatsapp','sistema')),
  lida_em TIMESTAMPTZ,
  enviada_em TIMESTAMPTZ,
  erro TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE preferencias_notificacao (
  usuario_id UUID PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  push BOOLEAN NOT NULL DEFAULT TRUE,
  email BOOLEAN NOT NULL DEFAULT TRUE,
  whatsapp BOOLEAN NOT NULL DEFAULT FALSE,
  resumo_diario_email BOOLEAN NOT NULL DEFAULT FALSE,
  horario_resumo SMALLINT NOT NULL DEFAULT 8,
  tipos_silenciados TEXT[]                      -- ex: ['lembrete_plantao_1h']
);

CREATE TABLE contatos_externos_familia (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  familia_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nome VARCHAR(200) NOT NULL,
  telefone VARCHAR(20) NOT NULL,
  parentesco VARCHAR(50),
  receber_checkin BOOLEAN DEFAULT TRUE,
  receber_intercorrencia BOOLEAN DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- CHECK: máximo 5 contatos por família (via trigger)

CREATE TABLE assinaturas_web_push (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

---

## 4. Endpoints REST

| Método   | Rota                                      | Descrição                              |
| -------- | ----------------------------------------- | -------------------------------------- |
| GET      | `/api/v1/notificacoes`                    | Lista (filtra por lida/não lida)       |
| PATCH    | `/api/v1/notificacoes/:id/marcar-lida`    | Marca como lida                        |
| PATCH    | `/api/v1/notificacoes/marcar-todas-lidas` | Marca todas                            |
| GET      | `/api/v1/preferencias-notificacao`        | Lê preferências                        |
| PUT      | `/api/v1/preferencias-notificacao`        | Atualiza                               |
| POST     | `/api/v1/contatos-externos`               | Adiciona contato externo (máx 5)       |
| DELETE   | `/api/v1/contatos-externos/:id`           | Remove                                 |
| POST     | `/api/v1/web-push/inscrever`              | Salva inscrição Web Push               |
| GET/POST | `/api/v1/acessos-externos`                | Lista e cria convite temporário        |
| PATCH    | `/api/v1/acessos-externos/:id/revogar`    | Revoga imediatamente                   |
| POST     | `/api/v1/acesso-externo/abrir`            | Valida link + senha sem conta completa |
| POST     | `/api/v1/acesso-externo/orientacoes`      | Registra orientação quando permitida   |

---

## 5. Telas e componentes

| Rota                               | Página                                            |
| ---------------------------------- | ------------------------------------------------- |
| `/notificacoes`                    | `NotificacoesPage`                                |
| `/configuracoes/notificacoes`      | `NotificationSettingsPage`                        |
| `/configuracoes/contatos-externos` | `ExternalContactsPage` (apenas família)           |
| `/configuracoes/acessos-externos`  | `ExternalAccessManagementPage`                    |
| `/acesso-externo?token=...`        | `ExternalAccessPage` pública com senha temporária |

Componente `NotificationBadge` no header com contador atualizado por Supabase Realtime e polling de
60 segundos como contingência de conexão.

---

## 6. Disparos automáticos

Tabela de eventos:

| Evento                       | Quem recebe                 | Canal                          |
| ---------------------------- | --------------------------- | ------------------------------ |
| Convite de plantão           | Profissional                | push + email                   |
| Plantão aceito               | Família                     | push + email                   |
| Plantão iniciando em 1h      | Profissional + Família      | push                           |
| Check-in realizado           | Família + contatos externos | push + email + (WhatsApp stub) |
| Intercorrência no prontuário | Família + contatos externos | push + email + (WhatsApp stub) |
| Plantão finalizado           | Família + Profissional      | push                           |
| Pagamento confirmado         | Família + Profissional      | email                          |
| Avaliação recebida           | Profissional                | push                           |
| Estoque crítico de material  | Família                     | push + email                   |
| Resumo diário agregado       | Usuário optante             | email                          |

Eventos transacionais são gerados por triggers; início iminente, urgência, estoque e reforço são
mantidos pelo worker idempotente quando `NOTIFICACOES_WORKER_ENABLED=true`.

---

## 7. Email (Resend)

Templates em `apps/backend/src/modules/notificacoes/templates/`:

- `confirmar-cadastro.html`
- `redefinir-senha.html`
- `plantao-aceito.html`
- `plantao-iniciando.html`
- `checkin-realizado.html`
- `intercorrencia.html`
- `pagamento-confirmado.html`
- `estoque-critico.html`

Usar Handlebars ou MJML.

---

## 8. Push (Web Push API)

- Frontend pede permissão.
- Salva endpoint em `assinaturas_web_push`.
- Backend usa `web-push` (lib npm) para enviar.
- Chaves VAPID em env vars.

---

## 9. WhatsApp Cloud API

Interface no service:

```typescript
interface WhatsAppService {
  enviarMensagem(numero: string, template: string, params: Record<string, string>): Promise<void>;
}
```

Com `WHATSAPP_ENABLED=false`, a outbox permanece em modo stub para desenvolvimento. Quando a flag e
as credenciais oficiais estão configuradas, o worker envia templates aprovados pela Meta Cloud API,
persiste o identificador retornado e aplica retentativas sem duplicar o evento de origem.

---

## 10. Testes

- Contratos: filtros, telefone, credenciais e prazo de acesso.
- Rotas: autenticação, preferências, inscrição push e acesso público controlado.
- Frontend: badge de não lidas e navegação para a central.
- Frontend: opt-in do resumo diário, bloqueio sem canal de email e escolha do horário.
- Suíte local: 263 testes (54 shared, 137 backend e 72 frontend).
- Smoke local: preferências, contatos externos, convite temporário, abertura pública e revogação com
  autenticação e RLS reais, além do resumo diário idempotente na outbox.

---

## 11. Decisões técnicas

| Decisão                                     | Por quê                                                   |
| ------------------------------------------- | --------------------------------------------------------- |
| Tabela `notificacoes` central               | Histórico unificado, fácil exibir                         |
| Web Push nativo (não Firebase)              | Sem dependência de Google, mais simples                   |
| Outbox com stub e provedor oficial da Meta  | Desenvolvimento seguro e ativação por credenciais         |
| Limite de 5 contatos externos               | Regra de negócio                                          |
| Outbox por canal                            | Reenvio e falha não bloqueiam a transação de negócio      |
| Token e senha armazenados somente como hash | Vazamento do banco não revela as credenciais              |
| RPC para acesso externo                     | Recorte clínico, prazo e permissão são aplicados no banco |
| Resumo somente com contagens agregadas      | Evita transportar nomes e conteúdo clínico pelo email     |
| Chave por usuário e data local              | Reexecuções do worker não duplicam o resumo               |
| Notificação com canal `email`               | O resumo não aparece como item nem gera Web Push          |
| Envio vazio suprimido                       | Evita email diário sem atividade relevante                |

---

## 12. Pendências

- [ ] Aprovar os templates utilitários e validar o número empresarial na Meta.
- [x] Notificações in-app em tempo real com RLS e fallback por polling.
- [x] Resumo diário por email, opcional e idempotente.
- [x] Migration aplicada e fluxos principais validados no Supabase local.

---

## 13. Como validar manualmente

1. Como família, vá em `/configuracoes/contatos-externos` e cadastre 1 contato.
2. Force um check-in (módulo 6). Confira que:
   - Há notificação na sua lista (`/notificacoes`).
   - Recebeu push (se permitiu).
   - Recebeu email.
   - Registro em `notificacoes_whatsapp` com `status=stub` para o contato externo.
3. Marque como lida. Confira que badge no header zera.
4. Crie um acesso temporário, abra o link em janela anônima com a senha e registre uma orientação.
5. Revogue o acesso e confirme que as mesmas credenciais deixam de funcionar.
6. Em preferências, mantenha email ativo, habilite o resumo diário e escolha um horário.
7. Com aviso não lido ou plantão nas próximas 24 horas, execute o worker nesse horário e confirme
   um único item pendente na outbox; repita a execução e confirme que não há duplicidade.

## 13.1 Implementado em 2026-07-27

- Migration `20260727170000_notificacoes_avancadas.sql` com preferências, filas, contatos, RLS,
  acesso externo, orientações e auditoria.
- Central de notificações com filtros, leitura individual/coletiva e badge de não lidas.
- E-mail via outbox existente e Web Push nativo com service worker, VAPID e retentativas.
- Reforço único após 5 horas enquanto o convite e o plantão continuam válidos.
- Alertas automáticos para início em 1 hora, urgência em 12 horas e estoque crítico.
- Outbox idempotente de WhatsApp sem conteúdo clínico sensível: permanece em stub com a flag
  desligada e é enviada pela Meta Cloud API, com retentativas, quando habilitada.
- Link externo com senha temporária, expiração, revogação, permissões granulares e limite de tentativas.
- Migration `20260728100000_resumo_diario_email.sql` com opt-in, hora configurável, geração agregada
  em horário de Brasília e chave idempotente diária por usuário.
- Preferência exposta na API e na tela de configurações, dependente do canal geral de email.
- Worker cria o resumo apenas com a contagem de notificações não lidas e plantões das próximas 24
  horas; o canal exclusivo `email` impede item artificial na central e envio por Push.
- Worker também chama a rotina idempotente de prazo das exceções de presença a cada 5 minutos; o
  bloqueio de resposta no minuto 30 permanece síncrono no banco.
- O mesmo ciclo expira transferências de cuidado não respondidas após 7 dias e notifica as duas
  famílias sem duplicidade.
- Smoke `resumo_diario_email_idempotente`, validando primeira geração, segunda execução sem efeito e
  presença única na outbox protegida.
- Migration `20260728190000_notificacoes_realtime.sql` inclui `notificacoes` na publicação do
  Realtime de forma idempotente, preservando as policies de leitura por titular.
- O badge autentica o socket com o JWT atual, filtra eventos por `usuario_id`, invalida central e
  contador na mesma cache e remove o canal ao trocar de sessão ou desmontar.
- Polling de 60 segundos permanece ativo como recuperação; erro, timeout e reconexão do canal
  também forçam uma sincronização HTTP.
- Smoke `notificacoes_realtime_rls` abre um WebSocket real, cria um aviso sintético após a assinatura
  e confirma sua entrega antes de encerrar o socket.
- Smoke reproduzível por `pnpm smoke:local`, com dados sintéticos removidos automaticamente.

---

## 14. Links úteis

- [Regras §12](../02-regras-de-negocio.md#12-notificações)
- [Resend](../12-integracoes-externas.md#4-resend-email)
- [Coleção oficial da Meta para WhatsApp Cloud API](https://www.postman.com/meta/whatsapp-business-platform/overview)

---

Versão: 1.8 | Última atualização: 2026-07-29
