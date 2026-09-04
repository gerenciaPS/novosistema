# 12 — Integrações externas

> Como integrar cada serviço externo: Asaas, Resend, Supabase Storage, geolocalização e (futuro) WhatsApp.

---

## 1. Princípios gerais

- Toda integração externa é **encapsulada em um service** (`pagamentos.service.ts`, `email.service.ts`).
- A chave de API vai em **env var**, nunca no código.
- Toda chamada tem **timeout** explícito (default 10 s).
- Toda chamada com efeito colateral (cobrança, envio de email) é **idempotente** via `externalReference`.
- Webhooks têm **verificação de assinatura** quando o provedor oferece.
- Em sandbox/dev: usar contas de teste do provedor.
- Integrações devem ser encapsuladas por provedores (`ExternalProvider`) para permitir troca futura sem reescrever regra de negócio.

Camada recomendada:

```text
ExternalProvider
├── AsaasProvider
├── EmailProvider
├── StorageProvider
├── GeoProvider
└── WhatsappProvider
```

### 1.1 Resiliência obrigatória

Toda integração externa deve ter:

- timeout explícito;
- retry automático com backoff curto (ex.: 2 s, depois 5 s);
- idempotência;
- logs sanitizados;
- métricas de latência e erro.

Após falhas repetidas, usar circuit breaker:

```text
5 erros consecutivos
  ↓
circuit breaker abre
  ↓
não tenta enviar durante 2 minutos
  ↓
faz novo teste
  ↓
se voltou, fecha circuito
```

Eventos que não puderem ser processados devem ir para dead letter queue/tabela de retry.

```sql
fila_integracoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provedor VARCHAR(50) NOT NULL,
  payload JSONB NOT NULL,
  erro TEXT,
  tentativas INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL,
  proxima_execucao TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
)
```

### 1.2 Auditoria e observabilidade

Registrar chamadas externas relevantes em tabela sanitizada:

```sql
integracoes_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provedor VARCHAR(50) NOT NULL,
  endpoint TEXT NOT NULL,
  request JSONB,
  response JSONB,
  status VARCHAR(20),
  tempo_ms INT,
  request_id VARCHAR(100),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
)
```

Não gravar tokens, documentos, prontuário completo, dados clínicos ou payloads sensíveis em bruto.

Métricas mínimas:

- tempo médio Asaas;
- tempo médio Resend;
- falhas Asaas;
- falhas Email;
- tempo médio Storage.

### 1.3 Health check e versionamento

Criar endpoint:

```http
GET /health/integrations
```

Resposta esperada:

```json
{
  "asaas": "ok",
  "redis": "ok",
  "resend": "ok",
  "supabase": "ok",
  "storage": "ok",
  "maps": "ok"
}
```

Documentar versões de APIs externas usadas, por exemplo `Asaas API v3`, `Google Maps v4`, `Resend 2.1`.

### 1.4 Feature flags de integrações

```bash
ASAAS_ENABLED=true
EMAIL_ENABLED=true
WHATSAPP_ENABLED=false
MAPS_ENABLED=true
```

Se um serviço estiver fora do ar, a flag permite desligar a integração sem remover código.

---

## 2. Asaas — gateway de pagamento

### 2.1 Por que Asaas

Asaas é o gateway brasileiro escolhido pela cliente para:

- Cobrar a família via Pix, boleto ou cartão de crédito.
- Repassar automaticamente a parte do profissional via **transferência para Wallet ID** após o prazo de contestação.

### 2.2 Setup

1. Criar conta em https://www.asaas.com (e em https://sandbox.asaas.com para dev).
2. Obter `ASAAS_API_KEY` em Configurações → Integração.
3. Configurar env vars:
   ```bash
   ASAAS_API_KEY=...
   ASAAS_BASE_URL=https://api.asaas.com/v3
   # sandbox:
   # ASAAS_BASE_URL=https://api-sandbox.asaas.com/v3
   ASAAS_WEBHOOK_TOKEN=...           # validação de webhook
   ```

### 2.3 Conceitos

| Conceito              | O que é                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| **Customer**          | A família que paga. Criamos um por usuário-família.                                               |
| **Subaccount**        | A subconta do profissional (recebedor). Cada profissional tem uma.                                |
| **Wallet ID**         | Identificador da subconta usado no repasse. Gravamos em `perfis_profissional.asaas_wallet_id`.    |
| **Charge (Cobrança)** | A cobrança feita à família. Pode ser Pix, boleto ou cartão.                                       |
| **Transferência**     | Repasse posterior ao Wallet ID do profissional, liberado pelo worker após as regras de segurança. |
| **Webhook**           | Notificação do Asaas sobre mudança de status (pagamento recebido, estornado, etc.).               |
| **externalReference** | Nosso ID interno (UUID do plantão) usado para idempotência.                                       |

### 2.4 Fluxos

#### Onboarding do profissional (criar subconta)

Quando o profissional completa o perfil:

```typescript
// POST /accounts (Asaas) → cria subconta
const subaccount = await asaas.post('/accounts', {
  name: profissional.nomeCompleto,
  email: profissional.email,
  cpfCnpj: profissional.cpf,
  birthDate: profissional.dataNascimento,
  mobilePhone: profissional.telefone,
  address: profissional.logradouro,
  addressNumber: profissional.numero,
  complement: profissional.complemento,
  province: profissional.bairro,
  postalCode: profissional.cep,
});

await supabase
  .from('perfis_profissional')
  .update({ asaas_wallet_id: subaccount.walletId, asaas_subaccount_id: subaccount.id })
  .eq('usuario_id', profissional.usuarioId);
```

#### Cobrança sem split (quando família agenda plantão)

```typescript
// POST /payments (Asaas) → cobrança sem split
const cobranca = await asaas.post('/payments', {
  customer: familia.asaasCustomerId,
  billingType: metodo, // PIX | BOLETO | CREDIT_CARD
  dueDate: format(plantao.inicio, 'yyyy-MM-dd'),
  value: plantao.valorBruto,
  externalReference: plantao.id, // conciliação
  description: `Plantão Quero Cuidar - ${format(plantao.inicio, 'dd/MM HH:mm')}`,
});

await supabase.from('pagamentos').insert({
  plantao_id: plantao.id,
  asaas_cobranca_id: cobranca.id,
  asaas_external_reference: plantao.id,
  metodo,
  valor_bruto: plantao.valorBruto,
  taxa_plataforma: plantao.valorBruto * 0.15,
  valor_liquido: plantao.valorLiquido,
  status: 'PENDING',
});
```

O split imediato descrito na versão inicial deste documento não pode ser usado quando existe prazo
de contestação. O Asaas executa split no recebimento. Para repassar 24h depois, o worker usa:

```typescript
await asaas.post('/transfers/', {
  walletId: profissional.asaasWalletId,
  value: plantao.valorLiquido,
  externalReference: `pagamento:${pagamento.id}`,
});
```

#### Webhook (atualização de status)

```typescript
// POST /webhooks/asaas
app.post('/webhooks/asaas', async (req, res) => {
  const token = req.headers['asaas-access-token'];
  if (token !== process.env.ASAAS_WEBHOOK_TOKEN) {
    return res.status(401).end();
  }

  const evento = req.body;
  // evento.event: PAYMENT_RECEIVED | PAYMENT_REFUNDED | PAYMENT_OVERDUE | TRANSFER_DONE | ...
  switch (evento.event) {
    case 'PAYMENT_CONFIRMED':
    case 'PAYMENT_RECEIVED':
      await pagamentoService.marcarComoPago(evento.payment.externalReference);
      break;
    case 'PAYMENT_REFUNDED':
      await pagamentoService.marcarComoEstornado(evento.payment.externalReference);
      break;
    // ...
  }

  res.status(200).end();
});
```

Configurar URL do webhook em https://www.asaas.com/integracoes/webhook.

#### Estorno

```typescript
// POST /payments/{id}/refund
await asaas.post(`/payments/${cobranca.id}/refund`);
```

### 2.5 Cuidados

- **Sandbox vs produção**: nunca rode contra produção em dev. Variável `NODE_ENV` + URL diferentes.
- **Idempotência**: enviar mesmo `externalReference` duas vezes não cria cobrança duplicada (Asaas retorna a existente).
- **Webhooks são "at-least-once"**: o mesmo evento pode chegar duas vezes. Operações devem ser idempotentes no nosso lado (verificar status antes de aplicar).
- **Pix QR code**: a resposta da cobrança Pix inclui `encodedImage` (base64) e `payload` (copia-e-cola). Exibir no frontend.

---

## 3. Supabase Storage

### 3.1 Buckets

| Bucket                    | Visibilidade        | Conteúdo                                 |
| ------------------------- | ------------------- | ---------------------------------------- |
| `fotos-perfil`            | privado, signed URL | Foto de perfil de profissional e família |
| `videos-apresentacao`     | privado, signed URL | Vídeo de apresentação do profissional    |
| `documentos-profissional` | privado, signed URL | RG, comprovante, COREN                   |
| `documentos-paciente`     | privado, signed URL | Anexos de prontuário                     |
| `checkins`                | privado, signed URL | Fotos de check-in/out                    |

### 3.2 Estrutura de path

```
{bucket}/{usuario_id}/{subpasta}/{uuid}.{ext}
```

Exemplo: `documentos-profissional/<uuid-user>/identificacao/<uuid-arq>.jpg`.

### 3.3 RLS de bucket

Cada bucket tem policy correspondente:

```sql
-- Permitir que o usuário insira arquivos sob seu próprio path
CREATE POLICY "fotos-perfil-insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'fotos-perfil' AND (storage.foldername(name))[1] = auth.uid()::text);
```

### 3.4 Signed URLs

Para exibir arquivo no frontend:

```typescript
const { data, error } = await supabase.storage.from('fotos-perfil').createSignedUrl(path, 3600); // expira em 1h
```

Nunca expor o caminho direto do storage; sempre signed URL.

### 3.5 Upload grande

Vídeo de apresentação não deve passar pelo backend quando houver alternativa segura. Fluxo recomendado:

```text
Frontend
  ↓
Signed Upload URL
  ↓
Supabase Storage
```

O backend gera/autoriza a URL assinada, valida metadados e confirma o arquivo depois do upload. Isso reduz uso de memória e evita timeouts.

---

## 4. Resend (email)

### 4.1 Setup

1. Conta em https://resend.com.
2. Adicionar domínio (com SPF, DKIM, DMARC corretos).
3. Obter `RESEND_API_KEY`.
4. Env var:
   ```bash
   RESEND_API_KEY=...
   EMAIL_FROM="Quero Cuidar <nao-responda@querocuidar.com.br>"
   ```

### 4.2 Envio

```typescript
import { Resend } from 'resend';
const resend = new Resend(process.env.RESEND_API_KEY!);

await resend.emails.send({
  from: process.env.EMAIL_FROM!,
  to: usuario.email,
  subject: 'Verifique seu email',
  html: renderTemplate('verificar-email', { nome: usuario.nome, link }),
});
```

### 4.3 Templates

Templates em `apps/backend/src/modules/notificacoes/templates/`:

- `verificar-email.html`
- `redefinir-senha.html`
- `confirmacao-plantao.html`
- `lembrete-plantao-1h.html`
- `pagamento-confirmado.html`

Use `mjml` ou Handlebars para criar templates responsivos.

### 4.4 Cuidados

- Nunca enviar token cru em log. Apenas hash.
- Rate limit no envio (3 emails/min por destinatário).
- Bounces tratados via webhook do Resend (marcar email como inválido).
- Nunca enviar email durante a requisição principal. Grave o evento no banco/fila e processe em worker.

Fluxo:

```text
Cadastro
  ↓
Banco
  ↓
Fila
  ↓
Worker
  ↓
Resend
```

---

## 5. Geolocalização

### 5.1 Opções

**Google Maps** (pago): mais preciso, com Geocoding API + Distance Matrix.
**OpenStreetMap + Nominatim** (gratuito): para MVP, suficiente para validar raio.
**Mapbox**: meio termo, com mapa interativo bonito.

**Recomendação MVP**: começar com OpenStreetMap (gratuito) para validar funcionalidade e migrar para Google Maps se a precisão/UX não bastar.

### 5.2 Cálculo de distância (Haversine)

```typescript
export function distanciaMetros(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
```

Validação de check-in:

```typescript
const dist = distanciaMetros(checkin.lat, checkin.lon, paciente.lat, paciente.lon);
if (dist > 100) throw new AppError('CHECKIN_FORA_DO_RAIO', `Distância: ${Math.round(dist)}m`);
```

### 5.3 Captura no frontend

```typescript
navigator.geolocation.getCurrentPosition(
  (pos) => enviarCheckin({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
  (err) => mostrarErro('Não foi possível obter sua localização'),
  { enableHighAccuracy: true, timeout: 10000 },
);
```

### 5.4 ViaCEP (CEP brasileiro)

Gratuito, sem autenticação. Para autocompletar endereço:

```typescript
const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
const endereco = await r.json();
// endereco: { logradouro, bairro, localidade, uf, ... }
```

CEP/endereço deve ser geocodificado e armazenado também como `latitude` e `longitude` no cadastro do paciente. Depois disso, busca e check-in usam coordenadas persistidas em vez de geocodificar toda vez.

ViaCEP pode ser cacheado por 24 horas em Redis para evitar chamadas repetidas do mesmo CEP.

---

## 6. WhatsApp Business (parcial no MVP)

### 6.1 Status

Por padrão, a outbox permanece em **stub**. Com `WHATSAPP_ENABLED=true`, token oficial, Phone
Number ID, versão Graph explícita e templates previamente aprovados, o worker envia pela Meta Cloud
API e registra identificador, tentativas e falhas sem incluir conteúdo clínico sensível.

### 6.2 Opções para integração futura

- **WhatsApp Business API oficial** via provedor (Twilio, MessageBird, Zenvia, Take Blip).
- **Z-API** ou **Evolution API** (não oficiais; risco de bloqueio).

### 6.3 Recomendação

Usar a Meta Cloud API oficial. O adaptador `MetaWhatsAppProvider` preserva a interface estável
`enviarMensagem(numero, template, params)`, enquanto a outbox permite manter o canal desligado até a
aprovação operacional do número e dos templates.

---

## 7. Configuração centralizada

```typescript
// apps/backend/src/config/env.ts
import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'staging', 'production']),
  PORT: z.coerce.number().default(3000),
  FRONTEND_URL: z.string().url(),

  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),

  ASAAS_API_KEY: z.string(),
  ASAAS_BASE_URL: z.string().url(),
  ASAAS_WEBHOOK_TOKEN: z.string(),
  ASAAS_ENABLED: z.coerce.boolean().default(true),

  RESEND_API_KEY: z.string(),
  EMAIL_FROM: z.string(),
  EMAIL_ENABLED: z.coerce.boolean().default(true),

  REDIS_URL: z.string().url().optional(),

  GOOGLE_MAPS_API_KEY: z.string().optional(),
  MAPS_ENABLED: z.coerce.boolean().default(true),
  WHATSAPP_ENABLED: z.coerce.boolean().default(false),
});

export const env = EnvSchema.parse(process.env);
```

Se faltar variável obrigatória, o servidor **não sobe**.

---

## 8. Resumo das integrações por módulo

| Módulo          | Asaas                        | Resend                | Storage              | Geo               | WhatsApp |
| --------------- | ---------------------------- | --------------------- | -------------------- | ----------------- | -------- |
| 1 Autenticação  | —                            | ✅ verificação, reset | —                    | —                 | —        |
| 2 Perfis        | ✅ subconta profissional     | —                     | ✅ foto, vídeo, docs | ✅ CEP            | —        |
| 3 Pacientes     | —                            | —                     | ✅ foto opcional     | ✅ CEP, lat/lon   | —        |
| 5 Plantões      | ✅ cobrança                  | ✅ confirmação        | —                    | —                 | —        |
| 6 Check-in      | —                            | —                     | ✅ foto checkin      | ✅ validação raio | —        |
| 9 Pagamentos    | ✅ repasse, webhook, estorno | ✅ comprovante        | —                    | —                 | —        |
| 11 Notificações | —                            | ✅ todos templates    | —                    | —                 | ⚠️ stub  |

---

Versão: 1.1 | Última atualização: 2026-07-09
