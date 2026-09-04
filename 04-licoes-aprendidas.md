# 04 — Lições aprendidas do projeto antigo

> Catálogo de erros reais que foram cometidos no projeto original e que **não devem se repetir**. Cada item traz o que deu errado, por quê, a correção aplicada e — o mais importante — **como evitar desde o início no novo projeto**.

**Leitura obrigatória antes de iniciar qualquer módulo.**

---

## 1. Segurança e autorização

### 1.1 IDOR (Insecure Direct Object Reference) confirmados em 3 endpoints

- **O que deu errado**:
  1. Upload de anexos de paciente não verificava se o paciente pertencia ao usuário.
  2. Criação de plantão aceitava qualquer `pacienteId` sem validar propriedade.
  3. Rotas de avaliação permitiam consultar dados de qualquer usuário por ID arbitrário.
- **Por quê**: o código assumia que "se o usuário está autenticado, está autorizado", e usava `service_role` (que ignora RLS) com filtros incompletos.
- **Como foi corrigido**: validação explícita de ownership em cada query (`WHERE id = ? AND familia_id = ?`).
- **Como evitar no novo projeto**:
  - ✅ Toda query que acessa dados de outro usuário **valida ownership** explicitamente no service, antes de retornar.
  - ✅ **RLS habilitada** em todas as tabelas (camada extra de defesa).
  - ✅ Usar `service_role` **apenas** em jobs/crons internos, nunca em rotas de API.
  - ✅ Em revisão de PR, todo endpoint que recebe um `id` na URL deve provar que valida ownership (linha apontada no PR).

### 1.2 Service role usada em todas as operações sensíveis

- **O que deu errado**: a aplicação inteira usava a `service_role` key, que ignora RLS. Qualquer falha em filtro manual virava vazamento de dados real.
- **Por quê**: service role é necessária para operações administrativas, mas foi usada por conveniência em todo lugar.
- **Como evitar**: criar **dois clientes Supabase**:
  ```typescript
  // Para rotas de API autenticadas (respeita RLS do usuário)
  export const supabaseUser = (accessToken: string) => createClient(URL, ANON, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } }
  });

  // Apenas para crons, jobs internos, migrations
  export const supabaseAdmin = createClient(URL, SERVICE_ROLE);
  ```
  Documente em código quais serviços usam qual, e proíba `supabaseAdmin` em handlers de rota.

### 1.3 Tokens (reset, JWT) em logs

- **O que deu errado**: a URL completa de reset de senha (com token na query string) era gravada no log de info.
- **Por quê**: logs são replicados, retidos e acessíveis. Um segredo em log é um segredo comprometido.
- **Como evitar**:
  - ✅ Implementar `sanitizeForLog(obj)` desde o dia 1, que substitui valores em campos sensíveis por `[REDACTED]`.
  - ✅ Lista de campos: `password`, `senha`, `token`, `accessToken`, `refreshToken`, `secret`, `apiKey`, `authorization`.
  - ✅ Code review específico para logs antes de merge.
  - ✅ Logar apenas metadados úteis: `logger.info('Password reset email sent', { userId, email })` — nunca o token ou URL.

### 1.4 Reset de senha O(N) com bcrypt

- **O que deu errado**: para validar o token de reset, o código buscava **todos** os tokens válidos no banco e fazia `bcrypt.compare` em cada um. Em volume, isso travava o servidor.
- **Por quê**: sem índice para lookup direto, e bcrypt é propositalmente lento.
- **Como evitar** (referência: migration `20260430_harden_password_reset_tokens.sql`):
  ```sql
  CREATE TABLE tokens_reset_senha (
    id UUID PRIMARY KEY,
    usuario_id UUID NOT NULL REFERENCES usuarios(id),
    token_hash VARCHAR(64) NOT NULL UNIQUE,  -- HMAC-SHA256 do token, indexado
    expira_em TIMESTAMPTZ NOT NULL,
    usado_em TIMESTAMPTZ,
    criado_em TIMESTAMPTZ DEFAULT now()
  );
  CREATE INDEX idx_tokens_reset_token_hash ON tokens_reset_senha(token_hash);
  ```
  No código: gerar token aleatório (32 bytes), salvar `HMAC_SHA256(token, secret)` no banco, enviar `token` cru por email. Lookup por `token_hash` (O(log n) via índice). Sem bcrypt nesse fluxo.

---

## 2. Autenticação e tokens

### 2.1 Mismatch de nomes no payload JWT (`userId` vs `id`)

- **O que deu errado**: o middleware definia `req.user.userId`, mas vários controllers buscavam `req.user.id`. Erro só aparecia em runtime, em endpoints específicos.
- **Por quê**: sem tipagem rígida do payload, cada desenvolvedor (ou cada chamada da LLM) usava o nome que achava melhor.
- **Como evitar**:
  ```typescript
  // packages/shared/auth.ts
  export interface JWTPayload {
    userId: string;       // único nome aceito
    email: string;
    tipo: 'familia' | 'cuidador' | 'tecnico' | 'enfermeiro' | 'assistente' | 'empresa' | 'admin';
    iat: number;
    exp: number;
  }
  ```
  Augment de Express:
  ```typescript
  // apps/backend/src/types/express.d.ts
  declare global {
    namespace Express {
      interface Request {
        user?: JWTPayload;  // sempre JWTPayload, nunca outra forma
      }
    }
  }
  ```

### 2.2 Verificação de sessão Redis inconsistente

- **O que deu errado**: middleware checava `sessionService.exists()`, mas tinha fallback silencioso se Redis falhasse — em dev funcionava, em prod abria buraco.
- **Como evitar**: usar feature flag explícita. Em dev: `SESSION_REQUIRED=false`. Em prod: `SESSION_REQUIRED=true` e falhar fechado.

### 2.3 Frontend sem interceptor centralizado de Authorization

- **O que deu errado**: alguns serviços usavam `axios.create()` próprio, sem o interceptor que injeta o token. Resultado: requisições silenciosamente sem `Authorization`.
- **Como evitar**: **uma única** instância de cliente HTTP exportada de `lib/api.ts`. Toda chamada à API passa por ela. Interceptor injeta token + lida com refresh em 401.

### 2.4 Tokens em `localStorage`

- **O que deu errado**: access token e refresh token em `localStorage`, vulnerável a XSS.
- **Como evitar**:
  - ✅ **Refresh token**: cookie `HttpOnly, Secure, SameSite=Strict, Path=/api/v1/auth/refresh`.
  - ✅ **Access token**: variável em memória (Zustand store ou contexto). Perdido em refresh da página, recuperado via refresh token.
  - ✅ Em desenvolvimento, idem produção (não usar atalho).

### 2.5 Verificação de email "comentada" no código

- **O que deu errado**: a chamada que bloqueava login sem email verificado estava comentada (`// if (!user.emailVerificado) throw ...`). Foi assim "temporariamente" pelo DNS do Resend não estar pronto, e ficou.
- **Como evitar**:
  - ✅ Implementar verificação de email de forma **completa desde o início**.
  - ✅ Toggle via **feature flag**, nunca via comentário no código:
    ```typescript
    if (FEATURE_FLAGS.EMAIL_VERIFICATION_REQUIRED && !user.emailVerificado) {
      throw new Error('Email não verificado');
    }
    ```
  - ✅ Configurar Resend + DNS no módulo de fundação (módulo 0), antes do módulo de autenticação ir para produção.

### 2.6 Botão "modo desenvolvedor" no build de produção

- **O que deu errado**: na tela de login, havia um botão "Modo Desenvolvedor" que dava acesso total. Estava em todos os ambientes.
- **Como evitar**:
  ```typescript
  {import.meta.env.DEV && <BotaoModoDev />}
  ```
  Em build de produção, o tree-shaking remove o componente. Nunca confiar em uma flag em runtime que pode ser ativada via dev tools.

---

## 3. Banco de dados e schema

### 3.1 RLS desabilitada inicialmente em 15+ tabelas

- **O que deu errado**: tabelas criadas focando em funcionalidade; RLS ficou para depois. Supabase Advisor sinalizou. Migration `20260430_fix_supabase_security_advisor.sql` corrigiu em lote.
- **Como evitar**: **template de migration obrigatório** (em [`08-banco-de-dados.md`](./08-banco-de-dados.md)) que sempre inclui:
  ```sql
  CREATE TABLE pacientes (...);
  ALTER TABLE pacientes ENABLE ROW LEVEL SECURITY;
  CREATE POLICY pacientes_familia_own ON pacientes
    FOR ALL USING (familia_id = auth.uid());
  ```
  PR sem RLS na tabela = PR bloqueado pelo CI.

### 3.2 Divergências schema ↔ código

- **O que deu errado**: o código referenciava tabelas que não existiam (`cron_execution_logs`, `admin_alerts`), e nomes em inconsistência (português vs inglês: `notifications` vs `notificacoes`, `users.tipo` vs `user_type`).
- **Como evitar**:
  - ✅ **Definir padrão de nomenclatura no dia 1** (português, ver [`05-padroes-de-codigo.md`](./05-padroes-de-codigo.md)).
  - ✅ **Criar a migration antes do código** que usa a tabela.
  - ✅ **Gerar tipos automaticamente** via `supabase gen types typescript --local > apps/backend/src/database/types.ts`.
  - ✅ CI roda `pnpm types:generate` e falha se houver `diff` no arquivo gerado.

### 3.3 Tabelas duplicadas e nomes inconsistentes

- **O que deu errado**: `aceites_risco` e `aceites_risco_trabalhista` coexistiam por engano. Confusão sobre qual usar.
- **Como evitar**: padrão único definido antes; PR review específico para nomes de tabela.

### 3.4 Funções `SECURITY DEFINER` sem `search_path`

- **O que deu errado**: Supabase Advisor sinalizou funções vulneráveis a hijack de search_path.
- **Como evitar**:
  ```sql
  CREATE OR REPLACE FUNCTION minha_funcao() RETURNS void AS $$
  ...
  $$ LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public, pg_temp;  -- sempre explicitar
  ```

---

## 4. Fluxo de cadastro e perfil

### 4.1 Categoria do profissional não pré-preenchida

- **O que deu errado**: o profissional escolhia "cuidador" ou "técnico" no cadastro, mas ao entrar na tela "completar perfil", o campo aparecia vazio.
- **Como evitar**: salvar **imediatamente** no perfil básico tudo que foi capturado no registro, mesmo que parcial. Migration `20240310_add_profile_completion.sql` consertou no projeto antigo.

### 4.2 Campos opcionais surgindo depois

- **O que deu errado**: `profissao`, `como_ficou_sabendo`, `outros_telefones` foram adicionados via migration depois que o sistema já estava em uso.
- **Como evitar**: levantamento completo de campos **antes** de criar o schema. Discutir com a cliente cada campo do formulário. Documentar em [`modulos/02-cadastros-perfis.md`](./modulos/02-cadastros-perfis.md) **todos** os campos.

### 4.3 Cadastro permitia perfil incompleto operar

- **O que deu errado**: profissional sem foto/vídeo aparecia na busca, recebia plantões. Frontend dizia "obrigatório", backend aceitava.
- **Como evitar**:
  - ✅ Validação Zod no backend para todos os campos obrigatórios.
  - ✅ Estado de perfil: `incompleto | completo` armazenado no banco.
  - ✅ Endpoints de operação (busca, plantão) **filtram** por `perfil_completo = true`.

---

## 5. Frontend e integração API

### 5.1 API URL hardcoded

- **O que deu errado**: `const API_URL = 'http://localhost:3000/api/v1'` em arquivo de serviço. Build de produção quebrava.
- **Como evitar**:
  ```typescript
  const API_URL = import.meta.env.VITE_API_URL;
  if (!API_URL) throw new Error('VITE_API_URL não configurada');
  ```
  E `.env.production`, `.env.development` separados.

### 5.2 35 arquivos CSS paralelos sem composição

- **O que deu errado**: cada página tinha seu CSS, sem reúso. Cores e fontes duplicadas em dezenas de lugares. Mudar tema = trabalho gigante.
- **Como evitar**: Tailwind + design tokens em CSS variables + shadcn/ui. Ver [`06-design-system.md`](./06-design-system.md).

### 5.3 Componentes monolíticos (5000+ linhas)

- **O que deu errado**: `Calendario.tsx` com 5139 linhas, `AvaliacaoDiagnostica.tsx` enorme. Impossível de revisar, testar ou modificar com segurança.
- **Como evitar**:
  - ✅ Regra: nenhum componente passa de **300 linhas**. Se passar, refatore em subcomponentes.
  - ✅ ESLint rule: `max-lines` configurado.

### 5.4 `localStorage` como fonte de verdade de dados de negócio

- **O que deu errado**: pacientes, plantões, onboarding eram salvos em `localStorage`. Refresh perdia tudo. Race conditions com servidor.
- **Como evitar**:
  - ✅ Servidor é a **única fonte de verdade** para dados de negócio.
  - ✅ React Query cuida do cache; `localStorage` apenas para preferências de UI (tema, idioma).

### 5.5 Zero testes no frontend

- **O que deu errado**: nenhum teste em 45 páginas e 28 componentes.
- **Como evitar**: testes co-localizados com o componente; cobertura mínima de 70% em componentes críticos; e2e Playwright para fluxos golden. Ver [`09-estrategia-de-testes.md`](./09-estrategia-de-testes.md).

### 5.6 Sem dark mode

- **O que deu errado**: o usuário pediu, mas o sistema CSS não suportava. Retrofit seria caríssimo.
- **Como evitar**: tema claro/escuro nativo desde o módulo 0, via CSS variables e `data-theme`. Ver [`06-design-system.md`](./06-design-system.md).

---

## 6. Padrões recorrentes a internalizar

### 6.1 "Quando dúvida, valide novamente"
Toda rota que recebe um ID na URL deve responder a "este recurso pertence a este usuário?". Se a resposta envolver assumir, valide explicitamente.

### 6.2 "Nunca confie no frontend"
Validação de frontend é UX, não segurança. Toda regra precisa estar replicada (e ser autoridade) no backend.

### 6.3 "Schema antes do código"
Defina tabelas e RLS antes de escrever services. Mude o schema via migration nova, nunca editando migration antiga.

### 6.4 "Comente apenas o porquê, não o quê"
Bom nome > comentário. Comentário só para invariante não óbvia ou workaround documentado.

### 6.5 "Teste a feature, não o mock"
Em integração, use Supabase real (banco de teste). Mock só em unit de service, isolando regra de negócio.

### 6.6 "Feature flag, nunca código comentado"
Se algo está temporariamente desligado, use flag. Código comentado é dívida invisível.

---

## 7. Erros de integração funcional e fluxo de produto

### 7.1 Módulos que não conversam entre si

- **O que deu errado**: cadastro de cliente assistido, calendário, agenda profissional, notificações e plantões não refletiam os mesmos dados. Era possível cadastrar/excluir paciente e o calendário continuar exibindo nomes antigos ou inexistentes.
- **Por quê**: frontend usava dados mockados, `localStorage`, cache antigo ou endpoints não integrados.
- **Como evitar**: backend é a fonte única da verdade. Todo módulo crítico deve consumir dados persistidos. Calendário, agenda, notificações e busca não podem usar mocks em ambiente integrado.

### 7.2 Manifestação de interesse tratada como confirmação

- **O que deu errado**: profissionais diferentes conseguiam "aceitar" a mesma demanda aberta.
- **Por quê**: o sistema confundiu "Tenho interesse" com confirmação do plantão.
- **Como evitar**: "Tenho interesse" apenas registra interesse. A família recebe a lista de interessados e escolhe o profissional. Somente a escolha da família muda o plantão para agendado.

### 7.3 Check-in e prontuário fora do fluxo correto

- **O que deu errado**: sistema permitia check-in em plantão passado e acesso ao prontuário sem plantão ativo.
- **Por quê**: check-in, check-out e prontuário não estavam rigidamente vinculados ao status e à janela do plantão.
- **Como evitar**: check-in só dentro da janela autorizada ou por autorização excepcional da família. Prontuário só abre após check-in válido e fecha após check-out.

### 7.4 Escalação sem respeitar disponibilidade real

- **O que deu errado**: na escalação apareciam profissionais cadastrados, mas não necessariamente disponíveis.
- **Por quê**: a seleção não cruzava disponibilidade real com conflito de agenda.
- **Como evitar**: escalação direta só lista profissionais disponíveis naquele dia/turno e sem plantão conflitante. Busca geral pode mostrar indisponíveis sinalizados, mas não clicáveis para contratação direta.

### 7.5 Botões sem efeito ou sem feedback

- **O que deu errado**: ações como "Tenho interesse", "confirmar troca" e "cancelar profissional" não geravam efeito claro.
- **Por quê**: falta de contrato claro entre ação, mudança de status e feedback visual.
- **Como evitar**: toda ação crítica deve retornar resposta visível, mudança de status, atualização de cache e, quando aplicável, notificação ao outro usuário. Botão sem efeito é falha bloqueante.

---

## 8. Quadro-resumo: top 15 contramedidas

| # | Erro | Contramedida obrigatória |
|---|---|---|
| 1 | IDOR | Validar ownership em toda query |
| 2 | Tokens em log | `sanitizeForLog()` desde dia 1 |
| 3 | Token em localStorage | Refresh em cookie HttpOnly + access em memória |
| 4 | RLS desligada | Template de migration sempre inclui `ENABLE RLS` |
| 5 | Reset O(N) com bcrypt | HMAC indexável para lookup |
| 6 | Nomes inconsistentes JWT | Interface `JWTPayload` única |
| 7 | Service role em rota | Dois clientes Supabase separados |
| 8 | Schema ≠ código | `supabase gen types` no CI |
| 9 | `localStorage` para dados | React Query como cache do servidor |
| 10 | Sem dark mode | Tokens em CSS variables desde dia 1 |
| 11 | Módulos usando dados divergentes | Backend persistido como fonte única em todos os módulos críticos |
| 12 | Interesse tratado como aceite | `interesse_manifestado` não agenda plantão; família precisa selecionar |
| 13 | Check-in fora da janela | Validar status, data, hora, geolocalização e autorização excepcional |
| 14 | Prontuário fora de plantão ativo | Abrir após check-in e bloquear após check-out |
| 15 | Botão sem efeito | Toda ação crítica gera mudança de status, feedback ou notificação |

---

## Fontes deste documento

- `RELATORIO_AUDITORIA_SEGURANCA_BUGS_PERFORMANCE.md`
- `DEBUG_TOKEN_AUTHORIZATION_FIX.md`, `DEBUG_TOKEN_FIX.md`
- `CORRECAO_AUTENTICACAO.md`, `RESUMO_CORRECOES_CADASTRO_LOGIN.md`
- `AJUSTES_CADASTRO_PROFISSIONAL.md`, `CAMPOS_OPCIONAIS_ADICIONADOS.md`
- `VERIFICACAO_EMAIL_DESABILITADA.md`, `BANCO_LIMPO.md`
- Migrações: `20260430_*`, `20240310_*`, `20240311_*`

---

Versão: 1.1 | Última atualização: 2026-07-09
