# 06 — Design system

> Tokens visuais, tema claro/escuro, componentes base e regras de acessibilidade. **Implementar este sistema antes de criar qualquer página** (faz parte do módulo 0 — Fundação).

---

## 1. Por que isso importa

O projeto antigo tinha 35 arquivos CSS paralelos, cores e fontes duplicadas em dezenas de lugares, e mudar o tema exigia trabalho manual em cada tela. **Não vamos repetir esse erro.** Toda decisão visual aqui vira **uma única fonte de verdade** (CSS variables + Tailwind) e qualquer mudança de tema acontece em um lugar só.

---

## 2. Stack visual

- **Tailwind CSS v4** (com `@theme` e suporte nativo a CSS variables).
- **shadcn/ui** — base de componentes acessíveis (Radix UI por baixo).
- **Lucide React** — ícones (consistente, leve, customizável).
- **CSS variables** — fonte única dos tokens, permite trocar tema em runtime sem rebuild.
- **`class-variance-authority` (cva)** — variantes de componente tipadas.
- **`tailwind-merge`** + **`clsx`** — composição de classes sem conflito.

---

## 3. Design tokens

Os valores concretos vivem em um único arquivo: `apps/frontend/src/styles/theme-tokens.css`. O `globals.css` apenas os expõe ao Tailwind com nomes semânticos; componentes não devem repetir valores hexadecimais, famílias tipográficas, raios ou sombras.

### 3.1 Cores

Definidas semanticamente (não pelo nome da cor) para permitir tema claro/escuro nativo:

```css
/* apps/frontend/src/styles/theme-tokens.css */

:root {
  /* Cores neutras (background, surface, text) */
  --theme-color-page: #f5f2e9;
  --theme-color-panel: #ffffff;
  --theme-color-surface: #eee9de;
  --theme-color-border: #ddd4c0;
  --theme-color-text: #20302e;
  --theme-color-text-muted: #5e6f6b;
  --theme-color-text-disabled: #98a39f;

  /* Cor primária inicial, parametrizada para permitir troca futura da marca */
  --theme-color-primary-softest: #f3f8f7;
  --theme-color-primary-soft: #e3eeec;
  --theme-color-primary-light: #2a625d;
  --theme-color-primary-hover: #245550;
  --theme-color-primary: #1f4b47;
  --theme-color-primary-foreground: #ffffff;

  /* Cor secundária inicial, parametrizada para permitir troca futura da marca */
  --theme-color-secondary-light: #718f70;
  --theme-color-secondary: #5f7f5e;

  /* Estados semânticos */
  --theme-color-success: #557254;
  --theme-color-warning: #b4752e;
  --theme-color-danger: #ab3c34;
  --theme-color-info: #3f6f70;

  --theme-shadow-card: none;
  --theme-shadow-grid: none;
  --theme-shadow-modal: 0 18px 55px rgba(32, 48, 46, 0.2);
}

/* Tema escuro */
/* globals.css cria aliases Tailwind, por exemplo:
   --color-bg: var(--theme-color-page);
   --color-primary: var(--theme-color-primary); */
```

No Tailwind, use as classes: `bg-bg`, `text-text-muted`, `bg-primary text-primary-foreground`, etc.

O tom de texto secundário e o token semântico de sucesso foram refinados para contraste WCAG AA
no tema claro. `text-muted` alcança aproximadamente 4,73:1 sobre `page`, e `success` alcança
aproximadamente 4,74:1 sobre a superfície clara usada nos selos. O verde secundário da identidade
visual permanece em `#5f7f5e` e não deve ser usado como texto pequeno sobre fundos claros.

### 3.2 Tipografia

- **Família de corpo e controles**: pilha nativa do sistema (`-apple-system`, `BlinkMacSystemFont`, `Segoe UI`, `system-ui`, `sans-serif`) para leitura limpa e rápida.
- **Família exclusiva da marca no cabeçalho**: `Georgia` (fallback `Times New Roman`, `serif`). Usar somente em “Presença Saúde” ou no nome do sistema. Títulos de página e todos os elementos `h1`, `h2` e `h3` usam a fonte de sistema.
- **Pesos**: 400 (regular), 500 (medium), 600 (semibold), 700 (bold).
- **Escala** (rem):

| Token        | Tamanho | Uso                                     |
| ------------ | ------- | --------------------------------------- |
| `brand`      | 22 px   | Nome do sistema; Georgia, 600           |
| `card-title` | 14 px   | Título de card; sistema, 700            |
| `ui`         | 13 px   | Itens e botões; sistema, 400/600        |
| `small`      | 12 px   | Legendas e cabeçalhos; sistema, 400/700 |
| `shift`      | 11 px   | Plantão compacto; sistema, 600          |
| `micro`      | 10 px   | Data compacta; monoespaçada             |

- **Line-height**: 1,5 para corpo; 1,2 para títulos.
- **Letter-spacing**: 0 por padrão para todos os textos.

### 3.3 Espaçamento

Base de **4 px** (escala Tailwind padrão):

| Token | px  |
| ----- | --- |
| `1`   | 4   |
| `2`   | 8   |
| `3`   | 12  |
| `4`   | 16  |
| `6`   | 24  |
| `8`   | 32  |
| `12`  | 48  |
| `16`  | 64  |
| `24`  | 96  |

Espaçamento interno padrão de cards: `16px`. Gap estrutural padrão: `16px`. Células da grade usam `8px`; itens laterais usam `5px 7px`; botões superiores usam `6px 12px`.

### 3.4 Bordas e raios

| Token          | Raio                         |
| -------------- | ---------------------------- |
| `rounded-sm`   | 6 px (chips pequenos)        |
| `rounded-md`   | 8 px (botões, inputs)        |
| `rounded-lg`   | 14 px (cards)                |
| `rounded-xl`   | 16 px (modais)               |
| `tabs`         | 10 px (grupo de abas)        |
| `rule`         | 12 px (alertas informativos) |
| `rounded-full` | 999 px (avatar e badges)     |

### 3.5 Sombras

- Cards, painéis, grades, cabeçalhos e controles: `box-shadow: none`.
- Modal: `0 18px 55px rgba(32, 48, 46, 0.2)`.
- A classe `shadow-modal` é exclusiva de diálogos. Não usar classes de sombra em cards.

### 3.6 Identidade da Escala Home Care

A tela **Escala Home Care** é a referência visual oficial do produto. O restante do sistema deve reutilizar os tokens semânticos globais acima em vez de declarar uma segunda paleta local.

- Cabeçalhos: fundo elevado, borda suave, marca/título em verde escuro e subtítulo discreto.
- Cards: fundo branco no tema claro, raio de 14 px, borda de 1 px e sem sombra.
- Botão principal: `primary`; ações secundárias: `outline` ou `ghost`.
- Listas laterais: ícone no título, hover com `primary-50` e seleção com `primary-100`.
- Calendário: usa a mesma casca visual, mas preserva obrigatoriamente as cores funcionais de turno, a borda vermelha de pendência, o cifrão e os estados de cobertura.

### 3.7 Animações

- Duração padrão: `150 ms` (transições rápidas, hover/focus).
- Duração média: `300 ms` (entrada de modal, fade).
- Duração longa: `500 ms` (transições complexas).
- Easing: `cubic-bezier(0.4, 0, 0.2, 1)` (Tailwind `ease-in-out`).
- Respeitar `prefers-reduced-motion`.

---

## 4. Tema claro / escuro

### 4.1 Implementação

```typescript
// apps/frontend/src/lib/theme.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type Theme = 'light' | 'dark' | 'system';

interface ThemeStore {
  theme: Theme;
  setTheme: (t: Theme) => void;
}

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set) => ({
      theme: 'system',
      setTheme: (theme) => set({ theme }),
    }),
    { name: 'tema-quero-cuidar' },
  ),
);

// Aplica o atributo no <html>
export function aplicarTema(theme: Theme) {
  const resolved =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : theme;
  document.documentElement.setAttribute('data-theme', resolved);
}
```

No `main.tsx`, aplicar antes de renderizar (para evitar flash de tema errado).

### 4.2 Toggle de tema

Componente `ThemeToggle` no header, alterna entre `light`, `dark` e `system`. Estado persiste em `localStorage` (preferência de UI = OK em localStorage).

### 4.3 Regra

**Toda página, todo componente, todo estado** deve ser testado nos dois temas. Ponto de checklist de PR.

---

## 5. Componentes base (shadcn/ui)

Use shadcn/ui como base. Customize por composição, não por fork.

### Lista mínima para o módulo 0:

- `Button` (variantes: `default`, `secondary`, `outline`, `ghost`, `link`, `danger`).
- `Input`, `Textarea`, `Select`, `Checkbox`, `Radio`, `Switch`.
- `Label`, `FormField`, `FormMessage` (integração com react-hook-form).
- `Card`, `CardHeader`, `CardContent`, `CardFooter`.
- `Dialog` (modal), `Sheet` (gaveta lateral), `Popover`, `Tooltip`.
- `Toast` (notificações via sonner).
- `Tabs`, `Accordion`.
- `Avatar`, `Badge`.
- `Table` (com filtros, paginação).
- `Skeleton` (loading state).
- `Alert`, `AlertDialog`.
- `Calendar`, `DatePicker`.

### Componentes específicos do projeto (em `components/feedback/` e `components/layout/`):

- `CampoCEP` — busca via ViaCEP, autocompleta endereço.
- `UploadFotoAoVivo` — captura via câmera (não galeria).
- `MapaCheckin` — mostra raio de 100m no mapa.
- `BadgeSelo` — bronze/prata/ouro estilizados.
- `ScoreStars` — exibição de avaliação com casas decimais.
- `LayoutAutenticado` — header + sidebar + conteúdo.
- `LayoutPublico` — header simples + conteúdo (login, registro).

---

## 6. Acessibilidade (WCAG 2.1 AA — obrigatório)

- **Contraste de texto**: mínimo 4,5:1 (corpo) e 3:1 (título grande). Validar com axe DevTools.
- **Foco visível**: nunca remover `outline`. Customize via `:focus-visible` se quiser.
- **Tamanho mínimo de área tocável**: 44 × 44 px.
- **Navegação por teclado**: toda interação deve ser possível só com teclado. `Tab`, `Shift+Tab`, `Enter`, `Esc`, setas.
- **ARIA**: usar quando necessário. shadcn/ui já vem com ARIA correta no Radix.
- **Texto alternativo**: toda imagem tem `alt`. Ícone decorativo: `aria-hidden="true"`.
- **Formulários**: todo input tem `label` associado.
- **Cor não é a única informação**: erro não é "vermelho", é "vermelho + ícone + texto".
- **Movimento**: respeitar `prefers-reduced-motion`.

Test e2e Playwright com `@axe-core/playwright` em páginas críticas.

---

## 7. Responsividade (mobile-first obrigatório)

> ⚠️ **A grande maioria dos usuários acessa pelo celular.** Toda página é desenhada **primeiro para o celular**, e só depois adaptada para tablet e desktop. Tela só é considerada pronta se passa pelo "Teste do polegar" (ver §7.10) em um celular real.

### 7.1 Breakpoints

| Token  | Largura mínima | Público típico                     |
| ------ | -------------- | ---------------------------------- |
| (base) | 0 px           | Mobile pequeno (iPhone SE, 320 px) |
| `sm`   | 640 px         | Mobile grande, landscape           |
| `md`   | 768 px         | Tablet portrait                    |
| `lg`   | 1024 px        | Tablet landscape, laptop pequeno   |
| `xl`   | 1280 px        | Desktop                            |
| `2xl`  | 1536 px        | Desktop grande                     |

**Regra:** estilos base **sem prefixo** são para mobile. Adicione `md:` ou `lg:` apenas para sobreescrever no tamanho maior.

```tsx
{
  /* ✅ correto: mobile-first */
}
<div className="flex flex-col gap-4 md:flex-row md:gap-6">...</div>;

{
  /* ❌ errado: desktop-first com override em mobile */
}
<div className="flex-row gap-6 max-md:flex-col max-md:gap-4">...</div>;
```

### 7.2 Larguras mínimas de suporte

- **Suporte mínimo**: **320 px** (iPhone SE 1ª geração ainda em uso).
- **Layout otimizado**: 360-430 px (cobre 80% dos celulares Android e iPhones modernos).
- **Tablet**: 768 px+.
- **Desktop**: 1024 px+.

Nenhuma tela pode ter scroll horizontal em 320 px — isso é considerado bug de UI.

### 7.3 Viewport e meta tags

No `index.html`:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="theme-color" content="#10b981" media="(prefers-color-scheme: light)" />
<meta name="theme-color" content="#0f172a" media="(prefers-color-scheme: dark)" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="mobile-web-app-capable" content="yes" />
```

- `viewport-fit=cover` permite usar a área do notch/dynamic island do iPhone.
- `theme-color` colore a barra de status do navegador conforme o tema.
- **Nunca** usar `user-scalable=no` ou `maximum-scale=1` — acessibilidade obriga permitir zoom.

### 7.4 Safe areas (notch, dynamic island, barra inferior)

Usar variáveis CSS `env(safe-area-inset-*)`:

```css
.app-header {
  padding-top: env(safe-area-inset-top);
}
.app-footer-fixo {
  padding-bottom: env(safe-area-inset-bottom);
}
```

No Tailwind, expor como utilitários:

```ts
// tailwind.config — extensão
extend: {
  padding: {
    'safe-top': 'env(safe-area-inset-top)',
    'safe-bottom': 'env(safe-area-inset-bottom)',
  },
}
```

Toda barra fixa (header, bottom nav, FAB) **obrigatoriamente** respeita safe areas.

### 7.5 Áreas tocáveis (touch targets)

- **Mínimo absoluto**: 44 × 44 px (WCAG AAA: 48 × 48 px).
- **Espaçamento entre alvos clicáveis**: ≥ 8 px (evita toque acidental no vizinho).
- Em mobile, prefira `h-11` (44 px) ou `h-12` (48 px) para botões; nunca `h-9` em CTAs principais.
- Ícone-só sem label = botão com `aria-label` + área de toque ampliada (use `padding`, não tamanho do ícone).

```tsx
{
  /* ✅ correto: alvo de 48 px ainda que o ícone seja 24 px */
}
<button aria-label="Fechar" className="p-3">
  <X className="h-6 w-6" />
</button>;
```

### 7.6 Tipografia em mobile

- Corpo mínimo: **16 px** em inputs (menos que isso, o iOS dá zoom automático no foco, atrapalhando UX).
- Em listas densas, pode descer para 14 px em textos secundários, mas nunca em campos editáveis.
- Títulos: usar escala fluida em telas muito pequenas.
  ```css
  font-size: clamp(1.5rem, 5vw, 2.25rem); /* h1 que cresce do mobile ao desktop */
  ```

### 7.7 Layouts típicos por viewport

| Componente          | Mobile (< 768)                                           | Tablet (768-1023)      | Desktop (≥ 1024)      |
| ------------------- | -------------------------------------------------------- | ---------------------- | --------------------- |
| Navegação principal | **Bottom navigation** (5 ícones) + hamburger para extras | Sidebar colapsável     | Sidebar fixa          |
| Listagem            | Cards empilhados, 1 coluna                               | Cards 2 colunas        | Tabela ou 3-4 colunas |
| Formulários         | Campos 1 por linha, full-width                           | 1-2 colunas            | 2 colunas             |
| Modais              | **Bottom sheet** (sobem de baixo)                        | Centrais com max-width | Centrais              |
| Filtros             | Sheet lateral acionado por botão                         | Painel colapsável      | Painel sempre visível |
| Tabelas             | Convertem para cards ou rolagem horizontal controlada    | Tabela compacta        | Tabela completa       |

### 7.8 Padrões mobile específicos

- **Bottom navigation**: para perfil família e profissional, navegação principal fica em barra inferior fixa (4 a 5 ícones). Mais que 5 → último vira "Mais".
- **Bottom sheet** em vez de modal centralizado em mobile: gestualmente natural, ocupa área alcançável pelo polegar.
- **Pull-to-refresh** em listas (plantões, notificações).
- **Skeleton loading** em vez de spinner em tela cheia.
- **Floating Action Button (FAB)** para a ação primária da tela (ex: "Novo plantão"), respeitando safe-area-bottom.
- **Swipe actions** em itens de lista (deslizar para arquivar/excluir) — implementar com cuidado de acessibilidade (também ter botão visível para quem não usa swipe).
- **Sticky headers** com encurtamento ao rolar (header grande no topo, vira compacto ao descer).

### 7.9 Teclado virtual

Quando o teclado abre em mobile, o viewport encolhe e quebra layouts mal pensados.

- Usar `100dvh` (dynamic viewport height) em vez de `100vh` para containers full-height.
- Em formulários, garantir que o **campo focado** sempre fique visível (`scrollIntoView({ block: 'center' })` no `onFocus`).
- Botão "Salvar" do formulário **não** pode ficar coberto pelo teclado. Use `position: sticky` no rodapé do form, ou empurre com `padding-bottom` baseado em `visualViewport`.

```ts
useEffect(() => {
  const handler = () => {
    document.documentElement.style.setProperty(
      '--keyboard-offset',
      `${window.innerHeight - (window.visualViewport?.height ?? window.innerHeight)}px`,
    );
  };
  window.visualViewport?.addEventListener('resize', handler);
  return () => window.visualViewport?.removeEventListener('resize', handler);
}, []);
```

### 7.10 "Teste do polegar"

Toda tela mobile passa por este checklist antes do PR:

- [ ] Roda em **iPhone real** ou DevTools no modo iPhone SE (375 px) e Pixel 7 (412 px).
- [ ] **Sem scroll horizontal** em qualquer largura ≥ 320 px.
- [ ] Toda ação primária está alcançável **com uma mão** (zona inferior 2/3 da tela).
- [ ] Nenhum elemento clicável é menor que 44 px.
- [ ] Inputs têm 16 px+ (sem zoom no iOS).
- [ ] Header e footer respeitam safe areas (testar no iPhone com notch).
- [ ] Funciona em **landscape**.
- [ ] Funciona com **teclado aberto** (botões importantes não somem).
- [ ] Texto continua legível com `Configurações → Tamanho de texto` no máximo do sistema.
- [ ] Funciona com `prefers-reduced-motion` ativo.

### 7.11 Performance em mobile (essencial)

Mobile = rede mais fraca + CPU mais fraca. Regra de ouro:

- **First Contentful Paint < 2 s** em 4G simulado.
- **Bundle inicial < 200 KB gzip** (lazy-load por rota).
- **Imagens responsivas**: usar `srcset`/`sizes`, formato AVIF/WebP com fallback.
- **Fontes**: `font-display: swap`. Pré-carregar apenas Inter regular + semibold.
- Imagens de perfil/banner: signed URL com transformações (`?width=200&quality=80`).
- **Code splitting por módulo** (cada rota é um chunk).
- **Service Worker** para cache de assets (PWA — ver §7.12).
- Evitar listas longas sem virtualização (>50 itens: `react-virtual` ou paginar).
- Teste no Lighthouse mobile com throttling 4G: meta de pontuação ≥ 90 em Performance e Acessibilidade.

### 7.12 PWA (Progressive Web App)

A maior parte do uso será mobile via navegador. Para parecer um app, o sistema é PWA desde o módulo 0:

- **`manifest.json`** com ícones (192, 512, maskable), `display: 'standalone'`, `theme_color`, `background_color`.
- **Service Worker** com Workbox (cache de shell + estratégia network-first para API).
- **Instalável**: prompt "Adicionar à tela inicial" no Android; instruções para iOS.
- **Push notifications** via Web Push API (módulo 11).
- **Funciona offline (básico)**: tela de "Sem conexão" elegante; cache da última lista de plantões e do prontuário em rascunho.
- **Câmera e geolocalização** funcionam dentro do PWA (essencial para check-in).

### 7.13 Gestos e interações naturais

- **Tap** = clique primário.
- **Long press** = ações contextuais (evitar como única forma de acessar algo).
- **Swipe horizontal** = ações em item de lista (arquivar, favoritar).
- **Swipe vertical no bottom sheet** = fechar.
- **Pinch zoom**: liberado em páginas de visualização (foto de check-in, prontuário PDF).
- **Pull-to-refresh** em listas principais.
- **Haptic feedback** (Vibration API) em ações destrutivas confirmadas (ex: cancelar plantão).

### 7.14 Não fazer em mobile

- ❌ Hover como única forma de revelar informação.
- ❌ Tooltip ativado por hover (em mobile não funciona) — usar popover acionado por tap.
- ❌ Carrosséis com setas pequenas; preferir swipe + indicador de página.
- ❌ Formulários com mais de **5 campos por etapa** — quebre em wizard.
- ❌ Tabelas grandes com scroll horizontal sem indicação visual.
- ❌ Botões "Confirmar/Cancelar" no canto superior direito fora do alcance do polegar.
- ❌ Ações destrutivas sem confirmação ou sem possibilidade de desfazer.

---

## 8. Exemplo: Botão primário

```tsx
// components/ui/button.tsx (gerado por shadcn-cli, customizado)
import { cva } from 'class-variance-authority';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-md text-sm font-medium ' +
    'transition-colors focus-visible:outline-none focus-visible:ring-2 ' +
    'focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/90',
        outline: 'border border-border bg-transparent hover:bg-surface',
        ghost: 'hover:bg-surface',
        danger: 'bg-danger text-white hover:bg-danger/90',
      },
      size: {
        sm: 'h-9 px-3',
        md: 'h-10 px-4',
        lg: 'h-11 px-6',
      },
    },
    defaultVariants: { variant: 'default', size: 'md' },
  },
);
```

Uso:

```tsx
<Button>Salvar plantão</Button>
<Button variant="outline" size="sm">Cancelar</Button>
<Button variant="danger">Excluir</Button>
```

---

## 9. Estados padronizados

Todo componente que faz rede tem 4 estados:

1. **Loading** — usar `Skeleton` (não spinner genérico, exceto em ações).
2. **Empty** — ilustração + texto explicativo + CTA.
3. **Error** — `Alert` com mensagem clara + botão "Tentar novamente".
4. **Success** — toast curto.

Definir em `components/feedback/`:

- `LoadingSkeleton` (variantes por tipo de conteúdo).
- `EmptyState`.
- `ErrorState`.

---

## 10. Padrões visuais específicos do domínio

### 10.1 Status de plantão

| Status                  | Cor visual            | Uso                                                         |
| ----------------------- | --------------------- | ----------------------------------------------------------- |
| `vago`                  | cinza                 | Demanda criada, ainda sem profissional confirmado           |
| `convite_enviado`       | amarelo/laranja claro | Convites disparados, aguardando resposta                    |
| `interesse_manifestado` | azul claro            | Profissional demonstrou interesse; família precisa escolher |
| `em_negociacao`         | roxo ou laranja       | Valor em negociação                                         |
| `agendado`              | verde                 | Profissional confirmado                                     |
| `em_andamento`          | azul                  | Check-in realizado, plantão ativo                           |
| `finalizado`            | cinza escuro          | Check-out e prontuário concluídos                           |
| `cancelado`             | vermelho              | Plantão cancelado                                           |
| `expirado`              | cinza                 | Convite ou demanda perdeu validade                          |

O status visual sempre reflete o status oficial do backend. Nenhuma tela deve calcular status apenas no frontend.

### 10.2 Calendário

O calendário é a **Central de Gestão da Assistência**, componente crítico para família e
profissional. Deve ser responsivo, acessível e sempre sincronizado com o backend.

- Desktop: visões mensal e semanal, painel contextual e resumo de cobertura/financeiro.
- Mobile: agenda diária como padrão, com alternância de visão sem comprimir uma grade ilegível.
- Cada evento prioriza horário e status; detalhes aparecem em painel sem retirar o contexto.
- Lacunas de cobertura recebem destaque proporcional à urgência.
- Cor nunca é o único indicador de status, origem profissional ou pendência.
- Plantões noturnos atravessam visualmente a meia-noite.
- Deve existir alternativa em lista/tabela e operação completa por teclado.
- Arrastar e soltar, se implementado, é apenas um atalho opcional.

Layout, comportamento e critérios completos estão em
[`modulos/13-central-gestao-assistencia.md`](./modulos/13-central-gestao-assistencia.md).

### 10.3 Notificações

Notificações devem ter tratamentos visuais distintos:

- comum;
- urgente;
- pendente de ação;
- vencida/expirada.

Notificação pendente de ação deve deixar claro qual decisão falta, por exemplo escolher profissional, aprovar check-in excepcional ou responder negociação.

### 10.4 Formulários longos

Avaliação diagnóstica do cliente assistido, cadastro profissional e cadastro do paciente devem ser wizards em etapas curtas, com salvamento progressivo. Não criar formulário único longo para esses fluxos.

### 10.5 Empty states orientativos

Empty state sempre orienta o próximo passo. Exemplo:

> Não encontramos profissionais disponíveis. Você pode criar uma demanda de plantão.

Quando não houver fluxo possível, oferecer explicação curta e CTA claro.

### 10.6 Ações críticas

Cancelamento, seleção de profissional, check-in excepcional, aceite de plantão e confirmação de pagamento exigem padrão visual consistente:

- botão primário para ação esperada;
- botão secundário para voltar/cancelar;
- botão destrutivo para cancelamento/exclusão;
- botão de urgência para fluxos críticos;
- botão pendente de confirmação quando a ação ainda depende de outra parte.

---

## 11. Não fazer

- ❌ Estilos inline (`style={{ ... }}`) exceto para valores calculados dinamicamente.
- ❌ CSS por arquivo separado (`Componente.css`). Tailwind cobre tudo.
- ❌ Cores hardcoded (`#10b981`, `rgb(0,...)`). Sempre via token.
- ❌ Magic numbers em espaçamento (`marginTop: 13`). Sempre escala Tailwind.
- ❌ Esquecer dark mode. Toda PR é testada nos dois temas.

---

## 12. Onboarding de componente novo

Quando criar componente novo:

1. Buscar em shadcn/ui se já existe.
2. Se for específico do projeto, criar em `components/` (UI genérico) ou `modules/X/components/` (específico do módulo).
3. Usar Tailwind + cva. Sem CSS isolado.
4. Testar nos dois temas.
5. Testar navegação por teclado.
6. Adicionar teste de renderização básico (Vitest + Testing Library).

---

Versão: 1.3 | Última atualização: 2026-07-30 (Central de Gestão da Assistência)
