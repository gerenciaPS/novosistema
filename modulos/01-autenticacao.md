# Módulo 01 — Autenticação

> Status: 🟡 Em validação
> Última atualização: 2026-07-29

---

## 1. Objetivo

Permitir que usuários se cadastrem, façam login com segurança, verifiquem email, recuperem senha esquecida, e (opcionalmente) habilitem MFA. Toda a base de identidade do sistema.

---

## 2. Regras de negócio aplicáveis

- Senha mínima 8 caracteres com maiúscula, minúscula, número e caractere especial — [02-regras-de-negocio.md §1](../02-regras-de-negocio.md#1-cadastro-e-autenticação).
- 3 tentativas falhas → bloqueio 5 min.
- Conta nasce ativa **após verificação de email** (obrigatória no MVP — diferente do projeto antigo).
- Access token 1h em memória; refresh 7d em cookie HttpOnly.
- Timeout de inatividade 60 min.
- MFA TOTP opcional.
- Usuário só acessa funcionalidades operacionais após concluir o onboarding obrigatório do seu perfil.

---

## 3. Modelo de dados

### Tabelas

| Tabela                      | Descrição                                          | Migration                                                                           |
| --------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `auth.users`                | Identidade, senha, confirmação e sessões           | Gerenciada pelo Supabase Auth                                                       |
| `public.usuarios`           | Papel e estado do perfil na aplicação              | `20260713150000_criar_usuarios_auth.sql`                                            |
| `public.mfa_recovery_codes` | Hashes dos códigos de recuperação MFA de uso único | `20260714103000_criar_codigos_recuperacao_mfa.sql` + endurecimento `20260728040000` |

### Schema resumido

```sql
CREATE TABLE public.usuarios (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email VARCHAR(200) UNIQUE NOT NULL,
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('familia','cuidador','tecnico','enfermeiro','assistente','empresa','admin')),
  perfil_completo BOOLEAN NOT NULL DEFAULT FALSE,
  email_verificado BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_ativo BOOLEAN NOT NULL DEFAULT FALSE,
  ultimo_login TIMESTAMPTZ,
  aceite_termos_em TIMESTAMPTZ NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  deletado_em TIMESTAMPTZ
);

ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;

CREATE POLICY usuarios_self_select ON usuarios FOR SELECT USING (id = auth.uid());
```

Um trigger em `auth.users` cria e sincroniza `public.usuarios`. Senhas, refresh tokens e tokens de
email nunca são copiados para o schema público.

Os códigos de recuperação aparecem em texto somente uma vez. O banco armazena apenas o hash HMAC
SHA-256, protegido por `MFA_RECOVERY_CODE_PEPPER` dedicado, e a data de consumo. A tabela tem RLS
habilitada e acesso direto revogado de `anon` e `authenticated`; substituição e consumo passam por
RPCs que derivam o usuário de `auth.uid()`, e a substituição também exige `aal2` no JWT.

Quando `REDIS_URL` está configurada, bloqueios progressivos de login e contadores do rate limit são
compartilhados entre todas as instâncias do backend. Email e IP não aparecem nas chaves: o sistema
usa HMAC-SHA256 com `AUTH_ATTEMPT_KEY_PEPPER`. As falhas são atualizadas por script Lua atômico,
com retenção de sete dias para preservar a escalada. Em desenvolvimento sem Redis, permanece um
fallback em memória; produção exige `SESSION_REQUIRED=true` e `REDIS_URL`.

Com `SESSION_REQUIRED=true`, a atividade da sessão também é compartilhada no Redis. A chave deriva
somente de um HMAC do `session_id` do token e expira após 60 minutos. Login cria a atividade;
requisições autenticadas e refresh validam e renovam o prazo atomicamente; promoção MFA substitui a
identidade da sessão; logout, recuperação e remoção do MFA limpam a chave. Redis indisponível ou
sessão ausente falham de forma fechada, sem transformar o timeout em uma proteção opcional.

---

## 4. Endpoints REST

| Método | Rota                                                     | Descrição                                                    |
| ------ | -------------------------------------------------------- | ------------------------------------------------------------ |
| POST   | `/api/v1/auth/registrar`                                 | Cadastra usuário (envia email de verificação)                |
| GET    | `/api/v1/auth/verificar-email?token_hash=...&type=email` | Verifica email                                               |
| POST   | `/api/v1/auth/reenviar-verificacao`                      | Reenvia email de verificação                                 |
| POST   | `/api/v1/auth/login`                                     | Faz login (gera access + refresh em cookie)                  |
| POST   | `/api/v1/auth/logout`                                    | Invalida sessão                                              |
| POST   | `/api/v1/auth/refresh`                                   | Renova access token a partir do cookie refresh               |
| POST   | `/api/v1/auth/esqueci-senha`                             | Envia email com link de reset                                |
| POST   | `/api/v1/auth/redefinir-senha`                           | Confirma nova senha com `token_hash` ou sessão temporária    |
| GET    | `/api/v1/auth/me`                                        | Retorna usuário autenticado                                  |
| POST   | `/api/v1/auth/mfa/iniciar`                               | Gera fator TOTP, QR code e chave manual                      |
| POST   | `/api/v1/auth/mfa/verificar`                             | Confirma o código e promove a sessão para `aal2`             |
| POST   | `/api/v1/auth/mfa/codigos-recuperacao`                   | Substitui e exibe 10 códigos de uso único; exige `aal2`      |
| POST   | `/api/v1/auth/mfa/recuperar`                             | Consome um código, remove o fator perdido e encerra a sessão |
| DELETE | `/api/v1/auth/mfa`                                       | Remove o fator TOTP e encerra as sessões                     |

Contas com fator TOTP verificado recebem somente uma sessão temporária `aal1` após a senha. O
backend exige o desafio MFA e uma sessão `aal2` antes de liberar endpoints protegidos.

### Exemplo: `POST /api/v1/auth/registrar`

**Body**:

```json
{
  "email": "maria@exemplo.com",
  "senha": "Senha@Forte1",
  "tipo": "familia",
  "aceiteTermos": true
}
```

**Response 201**:

```json
{
  "data": {
    "usuarioId": "uuid",
    "mensagem": "Conta criada. Verifique seu email."
  }
}
```

**Erros**:

- `400 VALIDACAO_FALHOU`
- `409 EMAIL_JA_CADASTRADO`

---

## 5. Telas e componentes do frontend

| Rota               | Página               | Componentes principais                                       |
| ------------------ | -------------------- | ------------------------------------------------------------ |
| `/login`           | `LoginPage`          | email, senha e recuperação                                   |
| `/registro`        | `RegisterPage`       | tipo de conta, email, senha e aceite                         |
| `/verificar-email` | `VerifyEmailPage`    | valida `token_hash` ou consome callback legado de sessão     |
| `/esqueci-senha`   | `ForgotPasswordPage` | solicitação de recuperação                                   |
| `/redefinir-senha` | `ResetPasswordPage`  | valida token e troca senha                                   |
| `/mfa`             | `MfaChallengePage`   | desafio TOTP ou recuperação por código de uso único          |
| `/seguranca/mfa`   | `MfaSettingsPage`    | QR code, ativação, códigos de recuperação e remoção do fator |
| `/painel`          | `HomePage`           | rota protegida e estado do perfil                            |

---

## 6. Casos de uso end-to-end

### Caso 1: Cadastro + verificação + login

1. Usuário acessa `/registro`, preenche email/senha/tipo.
2. Recebe email de verificação.
3. Clica no link → `/verificar-email?token_hash=...&type=email` (formato preferencial).
4. Sistema valida, marca `email_verificado=true`, redireciona para `/login`.
5. Usuário faz login → recebe access + cookie refresh.

### Caso 2: Recuperação de senha

1. `/esqueci-senha` → digita email → recebe email.
2. Link → `/redefinir-senha?token_hash=...&type=recovery` (formato preferencial).
3. Define nova senha; sistema invalida sessões antigas e redireciona para login.

Os callbacks também aceitam a sessão temporária retornada no fragmento pelo template padrão do
Supabase. Nesse modo, `access_token` e `refresh_token` são removidos imediatamente da URL, enviados
uma única vez ao backend para estabelecer a sessão de recuperação e descartados após a troca.

### Caso 3: Login com MFA

1. Usuário tem MFA ativo.
2. Após senha correta, o sistema mantém a sessão em `aal1` e redireciona para `/mfa`.
3. Chamadas protegidas com o token `aal1` retornam `403 MFA_NECESSARIO`.
4. Usuário insere o código de 6 dígitos.
5. Supabase valida o fator e emite access + refresh com `aal2`.

### Caso 4: Recuperação quando o autenticador foi perdido

1. Após a senha, o usuário chega ao desafio MFA em sessão `aal1`.
2. Seleciona "Recuperação" e informa um dos 10 códigos salvos na ativação.
3. O backend consome o código de forma atômica, remove o fator TOTP e apaga os demais códigos.
4. As sessões são encerradas e o usuário volta ao login.
5. Após entrar novamente, o usuário pode configurar um novo autenticador.

### Caso 5: Tentativa de IDOR (verificação)

1. Usuário autenticado A faz `GET /auth/me`.
2. Sistema retorna **apenas** dados de A.
3. Não há endpoint que receba `userId` na URL para esse perfil ler dado de outro.

---

## 7. Testes implementados

### Unit

- `auth-attempt-store.test.ts` — fallback local, bloqueio na terceira falha e limpeza após sucesso.
- `redis-auth-attempt-store.test.ts` — chave pseudonimizada, comando atômico, bloqueio compartilhado
  e falha fechada quando o Redis está indisponível.
- `rate-limit-store.test.ts` — email e IP não são persistidos em texto nas chaves distribuídas.
- `session-activity-store.test.ts` — chave HMAC, expiração, renovação atômica, troca após MFA e
  recusa de sessão inativa.
- `LoginPage.test.tsx` — validação do formulário antes de chamar a API.
- `HomePage.test.tsx` — sessão autenticada e encerramento da sessão.
- `auth-recovery-codes.test.ts` — formato, unicidade, normalização e hash dos códigos.
- `MfaChallengePage.test.tsx` — códigos TOTP e de recuperação inválidos não chegam à API.
- `logger.test.ts` — remoção de access token, refresh cookie e `Set-Cookie` dos logs.

### Integração

- `auth.routes.test.ts` — registro, cookie HttpOnly, refresh, `/me`, ativação MFA, geração e
  recuperação por código.
- `/me` deriva o usuário exclusivamente do bearer token; não aceita `userId` externo.
- Suíte completa atual: 263 testes Vitest (54 shared, 137 backend e 72 frontend).

### E2E

- Validação integrada em 2026-07-13 contra o projeto Supabase hospedado: confirmação de email,
  login, `/auth/me`, rotação do refresh token, logout global, recuperação de senha e login com a
  nova senha.
- A migration remota está sincronizada, os gatilhos foram exercitados e as contas temporárias
  foram removidas ao fim da validação.
- O Security Advisor do Supabase não apresenta avisos após a revogação de acesso RPC às funções
  internas dos gatilhos.
- O ciclo TOTP foi validado no Supabase hospedado: QR code, ativação, sessão `aal2`, recusa do token
  `aal1`, desafio em novo login e desativação com encerramento das sessões.
- Em 2026-07-14, o fluxo de recuperação foi validado no Supabase hospedado em 9 etapas: conta
  temporária, ativação TOTP, geração de 10 códigos únicos, novo desafio, consumo de um código,
  remoção do fator, revogação global dos refresh tokens, login posterior e limpeza dos códigos. A
  conta temporária foi excluída.
- As três migrations estão sincronizadas e o Security Advisor permanece sem avisos.
- Os links de confirmação e recuperação foram gerados administrativamente nessa validação, pois
  o SMTP transacional ainda não está configurado.
- A homologação Playwright local cobre autenticação, proteção de rota, onboarding e responsividade;
  fluxos com envio real de email continuam condicionados ao SMTP transacional.
- Em 2026-07-27, estado e códigos MFA foram migrados para JWT/RPC; a remoção administrativa de
  fatores ficou isolada numa única fronteira interna de recuperação. O smoke local valida a
  sincronização própria e a recusa de hash inexistente, e a allowlist legada chegou a zero.
- O teste `test:redis` validou duas instâncias reais contra Redis 7: bloqueio compartilhado de 5
  minutos, escalada para 10 minutos, limpeza após sucesso, contador distribuído do rate limit e
  timeout compartilhado de sessão por inatividade.
- Em 2026-09-09, confirmação e recuperação foram validadas com mensagens reais no Mailpit usando
  templates `token_hash`. A compatibilidade com callback de sessão também foi exercitada de ponta
  a ponta. O plano gratuito do projeto hospedado recusou a personalização dos templates sem SMTP
  próprio; por isso o suporte aos dois formatos permanece obrigatório até a configuração do SMTP.

---

## 8. Decisões técnicas

| Decisão                                              | Por quê                                                                |
| ---------------------------------------------------- | ---------------------------------------------------------------------- |
| Refresh em cookie HttpOnly                           | Mitiga XSS, lição #2.4 do projeto antigo                               |
| Supabase Auth como autoridade única                  | Evita duas implementações de senha, token e sessão                     |
| Backend valida com `auth.getUser`                    | Não confia apenas em JWT decodificado no cliente                       |
| Endpoints protegidos exigem `aal2` quando há fator   | Impede contornar o MFA chamando a API diretamente                      |
| Códigos de recuperação armazenados somente como HMAC | Um vazamento do banco não revela os códigos utilizáveis                |
| Recuperação remove o fator e os códigos restantes    | Evita reutilização e força configuração segura de um novo autenticador |
| Trigger `auth.users` → `public.usuarios`             | Mantém o perfil de negócio alinhado à identidade                       |
| RLS somente leitura para o próprio usuário           | Impede alteração direta de papel ou conclusão de perfil                |
| Token de email via `token_hash`                      | O token bruto não é persistido pela aplicação                          |
| Redis ativado por `REDIS_URL`                        | Compartilha bloqueios e limites entre múltiplas instâncias             |
| HMAC nas chaves de email e IP                        | Evita persistir identificadores pessoais em texto no Redis             |
| Script Lua para registrar falhas                     | Mantém contagem, nível e prazo atômicos sob concorrência               |
| Falha fechada com Redis configurado                  | Indisponibilidade não desativa silenciosamente a proteção de login     |
| Atividade de sessão com TTL atômico no Redis         | Aplica o limite de 60 minutos igualmente em todas as instâncias        |

---

## 9. Pendências e limitações conhecidas

- [ ] Configurar SMTP transacional (Resend + domínio remetente) no projeto Supabase hospedado. O
      provedor padrão atingiu o limite de envio e não é adequado para validação ou produção.
- [x] Recovery codes do MFA (10 códigos de uso único exibidos uma vez).
- [x] Setup, ativação, desafio e remoção de MFA pelo Supabase Auth.
- [x] Habilitar inscrição e verificação TOTP na configuração do Supabase.
- [ ] Suspensão administrativa de conta (depende do módulo admin futuro).
- [ ] OAuth (login com Google) — fora do MVP.
- [x] Redis distribuído para tentativas de login e rate limits, com fallback em memória somente
      quando `REDIS_URL` não está configurada.
- [x] Timeout distribuído de 60 minutos por inatividade, obrigatório em produção.

---

## 10. Como validar manualmente

> Siga este roteiro depois da implementação para confirmar que tudo funciona.

Antes deste roteiro, configure um SMTP transacional no Supabase hospedado. Sem ele, o cadastro e a
recuperação podem retornar limite de envio do provedor padrão mesmo com a aplicação correta.

1. Acesse `http://localhost:5173/registro`.
2. Preencha:
   - Email: um endereço real ao qual você tenha acesso.
   - Senha: `Senha@Forte1` (atende ao critério).
   - Tipo: "Família".
3. Clique em "Criar conta". Você deve ver mensagem "Conta criada. Verifique seu email".
4. Abra a mensagem de confirmação recebida na sua caixa de email.
5. Clique no link. Você deve ser redirecionada para `/login` com mensagem "Email verificado".
6. Faça login com o mesmo email e senha. Você deve ser redirecionada para a tela inicial.
7. Clique em "Sair". Você deve voltar para `/login`.
8. Em `/login`, clique em "Esqueci minha senha". Digite seu email.
9. Receba o email de reset, clique no link, defina uma nova senha.
10. Faça login com a nova senha — deve funcionar.

### Validação do Redis distribuído

1. Inicie um Redis 7 local ou informe uma instância de teste isolada.
2. Execute `REDIS_URL=redis://127.0.0.1:6379 pnpm --filter backend test:redis`.
3. Confirme a saída `redis_auth_attempt_e_sessao_distribuidos_ok`.

### Validação do MFA com uma conta já confirmada

1. Faça login e acesse `http://localhost:5173/seguranca/mfa`.
2. Clique em "Configurar autenticador", escaneie o QR code e informe o código de 6 dígitos.
3. Salve os 10 códigos exibidos. Eles não serão mostrados novamente.
4. Saia e entre novamente. Confirme que o sistema exige o código do aplicativo.
5. Saia outra vez, faça login, selecione "Recuperação" e use um dos códigos salvos.
6. Confirme que o sistema retorna ao login e permite entrar sem solicitar o fator removido.
7. Volte a `/seguranca/mfa` e configure um novo autenticador para manter a conta protegida.

Os arquivos base estão em `supabase/templates`; no projeto hospedado, copie seu conteúdo para os
templates de confirmação e recuperação do painel Auth.

**Se algo der errado**:

- Verifique o console do navegador (F12 → aba Console).
- Verifique se o email chegou (caixa de spam também).
- Confirme no painel do Supabase se o SMTP está ativo e consulte os logs de Auth.
- Verifique o backend em `http://localhost:3000/api/v1/health`.

---

## 11. Links úteis

- [Visão geral](../01-visao-geral.md)
- [Regras de negócio](../02-regras-de-negocio.md#1-cadastro-e-autenticação)
- [Segurança](../07-seguranca.md#2-autenticação)
- [Banco de dados](../08-banco-de-dados.md#41-usuarios)
- [Integrações: Resend](../12-integracoes-externas.md#4-resend-email)

---

Versão: 1.8 | Última atualização: 2026-07-29
