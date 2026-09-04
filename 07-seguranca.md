# 07 — Segurança

> Práticas obrigatórias de segurança. Tudo aqui é **não negociável** — vem direto das lições do projeto antigo, onde foram descobertas vulnerabilidades reais.

---

## 1. Princípios

1. **Defesa em profundidade** — toda regra crítica é aplicada em **2 camadas no mínimo** (código + RLS, ou frontend + backend).
2. **Negar por padrão** — só libera o que está explicitamente permitido.
3. **Princípio do menor privilégio** — usuário só tem acesso ao que precisa.
4. **Segredos fora do código** — sempre via env vars + cofre em produção.
5. **Logs sem segredos** — sanitização obrigatória.
6. **Validação tanto na entrada quanto na saída** — Zod nos dois lados.

---

## 2. Autenticação

### 2.1 Senhas

- Mínimo 8 caracteres, com pelo menos 1 maiúscula, 1 minúscula, 1 número, 1 caractere especial.
- Hash, política e troca de senha são responsabilidade exclusiva do **Supabase Auth**.
- A aplicação nunca armazena senha ou hash em tabelas próprias e nunca inclui senha em log.

### 2.2 Tokens

| Token                         | Onde armazena                                                 | Validade                   | Renovação                             |
| ----------------------------- | ------------------------------------------------------------- | -------------------------- | ------------------------------------- |
| Access token (JWT)            | Memória (Zustand store)                                       | 1 h                        | Via refresh                           |
| Refresh token                 | Cookie `HttpOnly, Secure, SameSite=Strict, Path=/api/v1/auth` | 7 d                        | Supabase Auth, com rotação a cada uso |
| Token de reset de senha       | Supabase Auth                                                 | 1 h                        | Uso único                             |
| Token de verificação de email | Supabase Auth                                                 | Conforme configuração Auth | Uso único                             |
| Fator TOTP (MFA)              | Supabase Auth                                                 | Enquanto habilitado        | Gerenciado pelo Supabase              |

### 2.3 Validação do JWT

O JWT é emitido pelo Supabase Auth. O backend não confia apenas no conteúdo decodificado: valida o
token com `supabase.auth.getUser(accessToken)` e carrega o papel de negócio da tabela `usuarios`
sob RLS. O identificador oficial continua sendo `auth.users.id` / `auth.uid()`.

**Nunca** usar outro nome para o ID do usuário (lição aprendida #2.1).

### 2.4 Rate limiting

- **Login**: 5 tentativas / 15 min por IP+email.
- **Reset de senha**: 3 requests / 15 min por email.
- **Registro**: 3 requests / hora por IP.
- **API geral autenticada**: 300 req / min por usuário.
- **API geral não autenticada**: 60 req / min por IP.

Implementação com `express-rate-limit` e store Redis quando `REDIS_URL` está configurada. Os
contadores de rota e o bloqueio progressivo por conta são compartilhados entre instâncias; chaves
de email e IP usam HMAC-SHA256 e não persistem os identificadores em texto. Com Redis configurado,
falhas do store interrompem a autenticação em vez de desativar silenciosamente a proteção.

### 2.5 MFA (TOTP)

- Fatores TOTP, QR e níveis `aal1`/`aal2`: Supabase Auth.
- Recovery codes: 10 códigos de uso único, exibidos uma vez e persistidos somente como HMAC com
  pepper dedicado.
- Obrigatório para admin (perfil futuro); opcional para outros.

---

## 3. Autorização (controle de acesso)

### 3.1 Camadas

1. **Middleware de autenticação** — valida JWT e popula `req.user`.
2. **Middleware de autorização** — verifica `req.user.tipo` permitido na rota.
3. **Service** — valida ownership (`familia_id = req.user.userId`).
4. **RLS no banco** — política nega tudo que não bate.

### 3.2 Ownership obrigatório

Toda query que acessa dados de outro usuário **valida** propriedade antes:

```typescript
// ❌ ERRADO (vulnerável a IDOR)
async function pegarPaciente(pacienteId: string) {
  return supabaseAdmin.from('pacientes').select().eq('id', pacienteId).single();
}

// ✅ CERTO
async function pegarPaciente(pacienteId: string, userId: string) {
  const { data, error } = await supabaseUser(token)
    .from('pacientes')
    .select()
    .eq('id', pacienteId)
    .eq('familia_id', userId) // dupla checagem além do RLS
    .single();
  if (error || !data) throw new AppError('PACIENTE_NAO_ENCONTRADO');
  return data;
}
```

### 3.3 RLS — exemplos

```sql
-- Tabela pacientes: família só vê os próprios
ALTER TABLE pacientes ENABLE ROW LEVEL SECURITY;

CREATE POLICY pacientes_familia_select ON pacientes
  FOR SELECT
  USING (familia_id = auth.uid());

CREATE POLICY pacientes_familia_insert ON pacientes
  FOR INSERT
  WITH CHECK (familia_id = auth.uid());

CREATE POLICY pacientes_familia_update ON pacientes
  FOR UPDATE
  USING (familia_id = auth.uid())
  WITH CHECK (familia_id = auth.uid());

-- Profissionais alocados ao plantão podem ver o paciente:
CREATE POLICY pacientes_profissional_alocado_select ON pacientes
  FOR SELECT
  USING (EXISTS (
      SELECT 1 FROM plantoes p
    WHERE p.paciente_id = pacientes.id
      AND p.profissional_id = auth.uid()
      AND p.status IN ('agendado', 'em_andamento', 'finalizado')
  ));
```

### 3.4 Dois clientes Supabase

```typescript
// apps/backend/src/config/supabase.ts

// Para chamadas autenticadas em handlers (passa token do usuário)
export function supabaseAuth(accessToken: string) {
  return createClient(URL, ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

// Apenas para crons e jobs internos. NUNCA em handler de rota.
export const supabaseAdmin = createClient(URL, SERVICE_ROLE_KEY);
```

O comando `pnpm security:boundaries`, executado dentro de `pnpm check` e da CI, bloqueia novos usos
de `supabaseAdmin` ou `SUPABASE_SERVICE_ROLE_KEY` fora de config, workers e uma allowlist legada
explícita. A allowlist deve diminuir a cada módulo endurecido e o verificador também falha quando
um item já corrigido não é removido dela.

Em 2026-07-27, pacientes, perfis, busca, plantões, presença e prontuários já operam com JWT/RLS. O
onboarding usa RPCs “meu perfil” que derivam a identidade de `auth.uid()`; uploads e leituras
privadas ficam restritos à pasta do mesmo usuário no Storage. As transições compostas de plantão e
presença usam locks e RPCs transacionais que também derivam o ator do JWT. Janela, raio, vínculo e
existência da foto de presença são revalidados no banco. Em pagamentos, as consultas usam o JWT
dos participantes; comandos financeiros são RPCs internas de escopo mínimo e o acesso
administrativo está isolado no webhook verificado e nos workers. MFA usa JWT/RPC para estado e
códigos; apenas a remoção de fatores perdida pelo usuário fica numa fronteira interna mínima. A
allowlist legada automática chegou a zero.

Fotos opcionais de pessoas assistidas usam bucket privado separado. O caminho contém família e
paciente, a confirmação deriva a família de `auth.uid()` e a aplicação nunca devolve o caminho
bruto: somente uma URL assinada temporária.

---

## 4. Validação

### 4.1 Entrada (request)

Toda rota valida o `body`, `query` e `params` com Zod:

```typescript
const CriarPlantaoBodySchema = z.object({
  pacienteId: z.string().uuid(),
  inicio: z.string().datetime(),
  duracaoHoras: z.number().int().min(1).max(24),
  valorBruto: z.number().positive(),
  modo: z.enum(['inteligente', 'livre', 'rapida', 'customizada']),
});

router.post('/plantoes', auth, validate(CriarPlantaoBodySchema), criarPlantaoController);
```

### 4.2 Saída (response)

Schemas de resposta em `packages/shared`:

```typescript
export const PlantaoResponseSchema = z.object({
  data: PlantaoSchema,
});
```

Em desenvolvimento, validar a resposta antes de enviar (em produção pode ser opcional para performance).

---

## 5. Sanitização

### 5.1 Logs

```typescript
// shared/utils/sanitize-log.ts
const CAMPOS_SENSIVEIS = new Set([
  'password',
  'senha',
  'token',
  'accessToken',
  'refreshToken',
  'secret',
  'apiKey',
  'authorization',
  'cpf',
  'rg',
  'diagnostico',
  'medicacao',
  'medicamentos',
  'prontuario',
  'latitude',
  'longitude',
  'geolocalizacao',
  'foto',
  'selfie',
  'biometria',
  'video',
]);

export function sanitizeForLog(obj: unknown): unknown {
  if (!obj || typeof obj !== 'object') return obj;
  const out: Record<string, unknown> = Array.isArray(obj) ? [...obj] : {};
  for (const [k, v] of Object.entries(obj)) {
    if (CAMPOS_SENSIVEIS.has(k.toLowerCase())) {
      out[k] = '[REDACTED]';
    } else if (typeof v === 'object' && v !== null) {
      out[k] = sanitizeForLog(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}
```

**Toda chamada de logger usa `sanitizeForLog`** quando há objeto:

```typescript
logger.info('Login attempt', sanitizeForLog({ email, ip, userAgent }));
```

### 5.2 SQL Injection

- Não use string concatenation para SQL. Sempre prepared statements (Supabase client já faz isso).
- Em queries cruas raras: `supabase.rpc('funcao', { param })` ou `client.query('... WHERE id = $1', [id])`.

### 5.3 XSS

- React escapa por padrão; cuidado com `dangerouslySetInnerHTML` (proibido sem aprovação).
- Headers: `helmet()` configura CSP, X-XSS-Protection, X-Content-Type-Options.

### 5.4 CSRF

- Refresh em cookie `SameSite=Strict` mitiga.
- Para máxima segurança em endpoints de mutação: validar `Origin`/`Referer` em produção.

---

## 6. Headers de segurança (Helmet)

```typescript
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"], // shadcn/ui inline styles
        imgSrc: ["'self'", 'data:', 'https://*.supabase.co'],
        connectSrc: ["'self'", 'https://*.supabase.co', 'https://api.asaas.com'],
        fontSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
  }),
);
```

---

## 7. CORS

```typescript
app.use(
  cors({
    origin: (origin, cb) => {
      const allowed = [process.env.FRONTEND_URL, 'http://localhost:5173'];
      if (!origin || allowed.includes(origin)) cb(null, true);
      else cb(new Error('CORS bloqueado'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  }),
);
```

Sem `origin: '*'` jamais. Sempre allowlist explícita.

---

## 8. Upload de arquivos

- **Validação de tipo** (MIME + extensão).
- **Limite de tamanho** (5 MB para foto, 50 MB para vídeo de apresentação).
- Vídeos devem ser comprimidos no cliente ou servidor quando possível, mantendo qualidade suficiente para identificação.
- **Antivírus** (futuro: ClamAV; no MVP, validar extensões e tipos rigorosamente).
- **Storage Supabase com signed URLs** (acesso temporário, nunca pública).
- **Nome do arquivo** gerado pelo servidor (UUID); nunca confiar no nome do cliente.
- **Path** segmentado por usuário e recurso (`{userId}/{resourceId}/{uuid}.ext`) e RLS no bucket.

---

## 9. Secrets management

### 9.1 Desenvolvimento

- `.env` na raiz de cada app, **nunca commitado**.
- `.env.example` commitado, com placeholders.
- `.gitignore` cobre `.env`, `.env.local`, `.env.*.local`.

### 9.2 Produção

- Variáveis no provedor (Fly.io secrets, Vercel env vars, AWS Secrets Manager).
- Rotação periódica de chaves (Supabase service role, Asaas API key).
- Nunca incluir secrets em logs, em mensagens de erro, em URLs.

### 9.3 Lista de secrets do projeto

```bash
# Backend
DATABASE_URL=
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=    # apenas em backend
REDIS_URL=

ASAAS_API_KEY=
ASAAS_BASE_URL=                # https://www.asaas.com/api/v3 (prod) / sandbox.asaas.com (sandbox)

RESEND_API_KEY=
EMAIL_FROM=

GOOGLE_MAPS_API_KEY=           # ou alternativa

FRONTEND_URL=
NODE_ENV=development|production

# Frontend
VITE_API_URL=
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_GOOGLE_MAPS_API_KEY=
```

---

## 10. LGPD

- Coletar **apenas o que é necessário** (minimização).
- **Consentimento explícito** para tratamento de dados sensíveis (saúde, biometria do prontuário).
- Consentimento específico para coleta e uso de foto ao vivo, vídeo, geolocalização e validação de identidade.
- **Direito ao esquecimento**: usuário pode solicitar exclusão; sistema marca como `deletado_em` e remove PII após período legal.
- **Portabilidade**: usuário pode exportar todos os seus dados em JSON.
- **Logs de acesso**: tabela `auditoria_acessos` registra quem acessou dado sensível, quando.
- **Termo de uso e política de privacidade** versionados; aceite registrado no banco.
- **Contato do encarregado (DPO)** disponível na plataforma.

---

## 11. Segurança específica do domínio Quero Cuidar

### 11.1 Dados clínicos, biométricos e geolocalização

Dados de saúde, diagnóstico, medicação, geolocalização, fotos, selfie, biometria, vídeo e prontuário nunca devem ser logados em conteúdo bruto.

Geolocalização só pode ser coletada durante fluxos justificáveis:

- check-in;
- check-out;
- disponibilidade por distância;
- busca autorizada.

Não coletar localização continuamente sem necessidade.

### 11.2 Check-in excepcional

Check-in fora da janela só pode ocorrer por solicitação excepcional do profissional e aprovação explícita da família, com motivo, timestamp, geolocalização, foto e auditoria.

### 11.3 Acesso temporário ao paciente

O profissional só acessa dados sensíveis do paciente quando estiver vinculado ao plantão e dentro da janela autorizada de acesso. Após o término, o acesso deve ser limitado conforme permissão definida pela família e sempre auditado.

Prontuário não pode ser acessado ou editado fora de plantão ativo, salvo acesso autorizado da família/equipe multidisciplinar com auditoria.

### 11.4 WhatsApp e canais externos

Nunca enviar dados sensíveis de saúde, prontuário completo, CPF, RG ou endereço completo por WhatsApp. Mensagens externas devem conter apenas informações mínimas e direcionar para login seguro.

### 11.5 Transições de plantão

Mudanças de status de plantão devem ser validadas no backend e registradas em auditoria. Exemplo: ninguém pode mudar `finalizado` para `agendado` sem fluxo administrativo explícito.

### 11.6 Auditoria obrigatória

Auditar obrigatoriamente:

- login/logout;
- acesso a prontuário;
- alteração de paciente;
- criação, alteração ou cancelamento de plantão;
- check-in/check-out;
- check-in excepcional;
- aceite de risco trabalhista;
- alterações financeiras;
- alteração de disponibilidade do profissional;
- acesso por equipe multidisciplinar.

---

## 12. OWASP Top 10 — checklist aplicado

| Categoria                   | Como mitigamos                                           |
| --------------------------- | -------------------------------------------------------- |
| A01 Broken Access Control   | Ownership + RLS + middleware autorização                 |
| A02 Cryptographic Failures  | Supabase Auth, TLS, rotação de tokens e cookies HttpOnly |
| A03 Injection               | Zod + parametrized queries                               |
| A04 Insecure Design         | ADRs, code review, testes de borda                       |
| A05 Security Misconfig      | Helmet, CSP, env validation, sem defaults em prod        |
| A06 Vulnerable Components   | `npm audit` no CI, Dependabot                            |
| A07 Auth Failures           | Rate limit, MFA, política de senha                       |
| A08 Software/Data Integrity | Lockfile commitado, SRI quando aplicável                 |
| A09 Logging Failures        | Sanitize, níveis de log, requestId                       |
| A10 SSRF                    | Allowlist de URLs externas; validar input de upload      |

---

## 13. Testes de segurança

- Teste IDOR explícito em toda rota que recebe ID de recurso (ver [`09-estrategia-de-testes.md`](./09-estrategia-de-testes.md)).
- Teste de rate limit em rotas críticas.
- O limite global separa credenciais autenticadas por chave HMAC e usa IP pseudonimizado para
  requisições anônimas, evitando bloqueio cruzado entre usuários da mesma rede.
- Tabelas de reagendamento e recorrência concedem acesso administrativo explícito somente ao
  `service_role`; usuários continuam limitados ao `SELECT` protegido por RLS e às RPCs autenticadas.
- Teste de ownership: usuário A tenta acessar recurso de usuário B.
- `npm audit` no CI bloqueia merge se houver vulnerabilidade _high_ ou _critical_.

---

## 14. Resposta a incidentes (resumo)

- Em produção: monitoramento de erros (Sentry ou similar) + alertas em Slack.
- Em incidente real: rotacionar secrets imediatamente, notificar usuários afetados em até 72h (LGPD).
- Postmortem documentado em `docs/incidentes/<data>.md`.

---

Versão: 1.5 | Última atualização: 2026-07-29
