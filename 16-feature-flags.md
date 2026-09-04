# 16 — Feature flags

> Flags oficiais para ligar/desligar comportamentos sem comentar código. Toda flag deve ter default, dono e motivo.

---

## 1. Flags iniciais

| Flag                          | Default                        | Ambiente         | Descrição                                                       |
| ----------------------------- | ------------------------------ | ---------------- | --------------------------------------------------------------- |
| `EMAIL_VERIFICATION_REQUIRED` | `true`                         | todos            | Bloqueia login sem email verificado.                            |
| `MFA_ENABLED`                 | `true`                         | todos            | Permite ativar MFA.                                             |
| `SESSION_REQUIRED`            | `true` em prod, `false` em dev | backend          | Exige Redis para timeout de inatividade e proteção distribuída. |
| `ASAAS_ENABLED`               | `true`                         | backend          | Liga integração real com Asaas.                                 |
| `EMAIL_ENABLED`               | `true`                         | backend          | Liga envio real de email.                                       |
| `REPUTACAO_WORKER_ENABLED`    | `false` em dev, `true` em prod | backend          | Liga o recálculo periódico de score e selo.                     |
| `MATERIAIS_WORKER_ENABLED`    | `false` em dev, `true` em prod | backend          | Liga o cálculo diário de alertas de estoque.                    |
| `NOTIFICACOES_WORKER_ENABLED` | `false` em dev, `true` em prod | backend          | Liga reforços e alertas operacionais.                           |
| `WEB_PUSH_ENABLED`            | `false` em dev, `true` em prod | backend          | Liga o envio Web Push com chaves VAPID.                         |
| `WHATSAPP_ENABLED`            | `false`                        | backend          | Liga envio oficial Meta Cloud API.                              |
| `MAPS_ENABLED`                | `true`                         | backend/frontend | Liga geolocalização/mapas.                                      |
| `CHECKIN_EXCEPTION_ENABLED`   | `true`                         | backend/frontend | Permite solicitação de check-in excepcional.                    |
| `PWA_ENABLED`                 | `true`                         | frontend         | Liga service worker/manifest.                                   |
| `FEATURE_EMPRESAS`            | `false`                        | todos            | Libera fluxo completo de empresas.                              |
| `FEATURE_CHAT`                | `false`                        | frontend/backend | Libera chat interno futuro.                                     |
| `FEATURE_EQUIPE_MULTI`        | `false`                        | todos            | Libera equipe multidisciplinar externa.                         |

---

## 2. Regras de uso

- Nunca comentar código para desligar feature.
- Flag não substitui autorização.
- Flag não deve esconder dados inconsistentes; se algo está desligado, o usuário recebe mensagem clara.
- Toda flag nova precisa ser documentada neste arquivo e em `.env.example`.
- Em produção, mudar flag deve gerar registro de auditoria operacional.

---

Versão: 1.2 | Atualizado em: 2026-07-27
