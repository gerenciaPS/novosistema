# Módulo 04 — Busca de profissionais

> Status: 🟡 Pronto tecnicamente — validação da dona do produto pendente
> Última atualização: 2026-07-29

---

## 1. Objetivo

Permitir que a família encontre profissionais disponíveis pelos filtros oficiais (localização, valor, avaliação, tipo, selo etc.), favorite, e visualize o perfil público completo.

---

## 2. Regras de negócio aplicáveis

Ver [02-regras-de-negocio.md §4](../02-regras-de-negocio.md#4-busca-de-profissionais).

- Filtros: distância, disponibilidade, valor, experiência com diagnóstico, tipo, nota mínima, favoritos, tempo na plataforma, selo.
- Ordenação padrão por **score**.
- Indisponíveis aparecem com badge mas **não são clicáveis** para contratação.
- Profissionais com `perfil_completo=false` **não aparecem**.
- Quando não houver profissional disponível, o sistema deve orientar a família e oferecer CTA para criar demanda aberta de plantão.

---

## 3. Modelo de dados

O módulo adiciona coordenadas ao perfil profissional e a tabela `favoritos`:

```sql
CREATE TABLE favoritos (
  familia_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  profissional_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (familia_id, profissional_id)
);

ALTER TABLE perfis_profissional
  ADD COLUMN latitude NUMERIC(9,6),
  ADD COLUMN longitude NUMERIC(9,6);

ALTER TABLE favoritos ENABLE ROW LEVEL SECURITY;

CREATE POLICY favoritos_familia ON favoritos
  FOR ALL USING (familia_id = auth.uid()) WITH CHECK (familia_id = auth.uid());
```

A busca usa `perfis_profissional` + `usuarios` e as coordenadas do paciente para calcular a distância. CPF, RG, endereço exato e contatos das referências não fazem parte do perfil público.

A experiência clínica pública é indexada em `busca_experiencia` (`tsvector`) a partir de
especialidade, formação, relato de experiência, casos clínicos, cursos, especializações e bio. O
índice GIN usa configuração em português e normalização de acentos; a RPC filtra antes de devolver
os perfis e não recebe nem retorna o diagnóstico cadastrado do paciente.

---

## 4. Endpoints REST

| Método | Rota                                | Descrição                          |
| ------ | ----------------------------------- | ---------------------------------- |
| GET    | `/api/v1/profissionais/buscar`      | Busca com filtros via query string |
| GET    | `/api/v1/profissionais/:id`         | Perfil público do profissional     |
| POST   | `/api/v1/favoritos/:profissionalId` | Marca como favorito                |
| DELETE | `/api/v1/favoritos/:profissionalId` | Remove favorito                    |
| GET    | `/api/v1/favoritos`                 | Lista favoritos                    |

### `GET /profissionais/buscar?...`

Query params:

- `pacienteId` (obrigatório — usado para calcular distância)
- `termo` (nome, código público, profissão ou especialidade)
- `tipo` (`cuidador|tecnico|enfermeiro|assistente`)
- `distanciaMaxKm` (default 50)
- `valorMin`, `valorMax`
- `notaMin` (0-5)
- `selo` (`bronze|prata|ouro`)
- `apenasFavoritos` (bool)
- `apenasPlantoes` (bool; exclui a equipe multidisciplinar do convite direto)
- `disponibilidadeEm` (data + hora)
- `disponibilidadeAte` (fim do intervalo pretendido; opcional)
- `apenasDisponiveis` (bool)
- `ordenarPor` (`score|distancia|valor`, default `score`)
- `pagina`, `tamanhoPagina`

Response: `{ data: [{ profissional, distanciaKm, disponivel, motivoIndisponibilidade, favorito }], paginacao: {...} }`.

`motivoIndisponibilidade` diferencia `fora_disponibilidade` de `conflito_agenda`. Somente plantões
confirmados (`agendado` ou `em_andamento`) bloqueiam a agenda; manifestações de interesse e
convites ainda não aceitos não reservam o horário.

---

## 5. Telas e componentes

| Rota                 | Página                      | Componentes                                                                   |
| -------------------- | --------------------------- | ----------------------------------------------------------------------------- |
| `/buscar`            | `PaginaBuscarProfissionais` | `FiltrosBusca` (lateral), `ListaCardsProfissional`, `Paginacao`               |
| `/profissionais/:id` | `PaginaPerfilProfissional`  | `HeaderProfissional`, `AvaliacoesPublicas`, `BotaoFavoritar`, `BotaoConvidar` |
| `/favoritos`         | `PaginaFavoritos`           | reutiliza `ListaCardsProfissional`                                            |

`CardProfissional`: foto, nome, tipo, selo, score, distância, valor, botão favoritar.

O contrato público também retorna `codigoPublico` no formato `QC-XXXXXXXX`. Esse código curto
serve para busca e identificação visual; o `usuarioId` continua sendo usado apenas internamente nas
ações da plataforma.

---

## 6. Casos de uso

### Caso 1: Família busca cuidador num raio de 10 km

1. `/buscar` com paciente A selecionado.
2. Aplica filtros: tipo "Cuidador", distância 10 km, nota mín 4.0.
3. Lista ordenada por score.

### Caso 2: Família favorita profissional

1. No card, clica estrela.
2. Persiste em `favoritos`.
3. Profissional fica acessível em `/favoritos` e fica priorizado em escala inteligente.

### Caso 3: Profissional incompleto não aparece

1. Profissional sem vídeo não aparece em nenhuma busca, ainda que tenha bom score teórico.

---

## 7. Testes

- Unit: cálculo de distância (Haversine), disponibilidade por dia/hora e contrato dos filtros.
- Integração: validação das rotas de busca, paginação e favoritos.
- Interface: identificação explícita de profissional assistente fora da escala regular.
- Interface: seletor de convite direto com busca por nome/código, categoria e favoritos.
- Unit: sobreposição de intervalos e permissão de plantões adjacentes.
- Interface: conflito sinalizado e seleção direta bloqueada.
- Interface: estado sem disponibilidade com CTA para demanda aberta.
- Interface: filtro por experiência com diagnóstico e aviso de compatibilidade baseada somente no
  relato declarado pelo profissional.
- Smoke local: busca por distância, detalhe público, favoritos idempotentes e conflito de agenda
  validados com JWT e RLS reais, além de termo clínico compatível e incompatível no full-text.

---

## 8. Decisões técnicas

| Decisão                                        | Por quê                                                                                   |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Distância calculada via Haversine no DB ou app | Suficiente para MVP; PostGIS pode entrar depois                                           |
| Filtro de disponibilidade via JSONB query      | Flexível, sem joins complexos no MVP                                                      |
| Paginação cursor-based ou offset               | Offset (limit/offset) é mais simples; mudar para cursor se houver problema de performance |
| Perfil público reduzido                        | Evita expor CPF, RG, endereço exato e contatos de referências                             |
| Coordenadas no perfil                          | Evita geocodificar novamente a cada busca                                                 |
| Intervalos semiabertos `[início, fim)`         | Permite que um plantão comece exatamente quando o anterior termina                        |
| Apenas agenda confirmada bloqueia              | Convites pendentes não impedem o profissional de avaliar outras oportunidades             |
| RPC pública de leitura com colunas fixas       | Impede que CPF, RG, telefone e endereço entrem acidentalmente no contrato da busca        |
| Mídia privada assinada com JWT                 | Somente fotos e vídeos de perfis completos recebem URL temporária                         |
| Full-text PostgreSQL em português              | Busca casos e experiência com stemming, acentos normalizados e índice GIN                 |
| Compatibilidade como informação declarada      | Evita apresentar o filtro como recomendação ou validação clínica da plataforma            |

---

## 9. Pendências

- [x] Busca por experiência específica com diagnóstico (full-text search).
- [ ] Ranking baseado em IA (futuro).

---

## 10. Como validar manualmente

1. Como família, vá em `/buscar`.
2. Selecione um paciente cadastrado.
3. Filtre por tipo "Cuidador" e distância 50 km.
4. Confira que aparecem apenas profissionais com perfil completo.
5. Favorite um profissional, vá em `/favoritos` e veja-o lá.
6. Clique no card → veja o perfil público com avaliações e botão "Convidar para plantão" (módulo 5).
7. Em `/plantoes/novo`, escolha convite direto e encontre o mesmo perfil por nome ou código público.
8. Informe início e fim que coincidam com um plantão confirmado e verifique o aviso "Conflito de agenda".
9. Confirme que o botão de seleção fica desabilitado e que existe CTA para criar demanda aberta.
10. No filtro "Experiência com diagnóstico", pesquise um caso declarado no perfil e confira o
    selo "Experiência compatível"; depois pesquise um termo não declarado e confirme que o perfil
    deixa de aparecer.

---

### 10.1 Endurecimento e validação em 2026-07-27

- Migration `20260727220000_endurecer_busca_profissionais.sql` com RPC de perfil público,
  verificação isolada de conflitos e política de Storage limitada às mídias publicadas.
- Busca, detalhe e favoritos deixaram de usar `service_role`; paciente e favoritos usam RLS normal.
- O smoke confirma também que CPF, RG e telefone não aparecem no detalhe público e que repetir o
  favorito é idempotente.
- A fronteira automática de segurança caiu de 11 para 10 pontos legados nesta etapa e chegou a 5
  após os endurecimentos subsequentes de Perfis e Plantões.
- Migration `20260728070000_busca_experiencia_profissional.sql` adiciona vetor full-text mantido
  por trigger, índice GIN e parâmetro clínico na RPC pública, sem ampliar as colunas expostas.
- Busca sem acento encontra termos acentuados e o filtro é executado no banco antes da assinatura
  das mídias; smoke real cobre resultado compatível e incompatível.
- Playwright local com duas contas confirma que um cuidador recém-liberado aparece para a família
  com pessoa assistida, distância calculável, categoria e preço corretos em viewport de 412 px.
- A tela de resultados foi aprovada no Axe após o token de sucesso do tema claro ser ajustado para
  contraste WCAG AA; todos os usuários, registros e objetos de Storage do cenário são removidos.
- Suíte completa com 263 testes (54 shared, 137 backend e 72 frontend), doze E2E Playwright, lint,
  typecheck, builds,
  lint do banco e smoke local aprovados.

---

## 11. Links úteis

- [Regras §4](../02-regras-de-negocio.md#4-busca-de-profissionais)
- [Banco §4.3](../08-banco-de-dados.md#43-perfis_profissional)
- [Geolocalização](../12-integracoes-externas.md#5-geolocalização)

---

Versão: 1.8 | Última atualização: 2026-07-29
