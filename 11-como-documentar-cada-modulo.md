# 11 — Como documentar cada módulo

> Template **obrigatório** que a LLM preenche em `modulos/XX-nome.md` ao concluir cada módulo. Não passa para o próximo módulo sem essa documentação atualizada.

---

## 1. Para quem é esta documentação

- Para a **pessoa dona do produto** validar o que foi entregue.
- Para a **próxima LLM** (mesmo modelo ou outra) continuar de onde parou, sem perder contexto.
- Para a **pessoa que herdar o projeto** entender por que decisões foram tomadas.

Pense nela como o **contrato do módulo**: o que ele faz, como, e como provar que funciona.

---

## 2. Template

Cole o template abaixo no novo arquivo `modulos/XX-nome.md` e preencha **todos** os campos. Não deixe seção vazia — escreva "Não aplicável" quando for o caso.

```markdown
# Módulo XX — <Nome do módulo>

> Status: 🟢 Pronto / 🟡 Em desenvolvimento / 🔴 Não iniciado
> Última atualização: AAAA-MM-DD

---

## Alterações desde a última versão

- <Ex.: Adicionado check-in excepcional.>
- <Ex.: Alterada regra de negociação de 5 para 3 rodadas.>
- <Ex.: Busca agora usa Score Presença.>

---

## 1. Objetivo

<O que este módulo entrega para o usuário final, em 2-3 frases. Não fale de tecnologia aqui — fale do valor.>

---

## 2. Regras de negócio aplicáveis

<Lista das regras de negócio deste módulo, com link para a seção correspondente em `02-regras-de-negocio.md`.>

- Regra X: <descrição curta>. Ver [`02-regras-de-negocio.md#seção`](../02-regras-de-negocio.md#seção).
- Regra Y: <descrição curta>.

---

## 3. Modelo de dados

### Tabelas

| Tabela | Descrição | Migration |
|---|---|---|
| `nome_tabela` | <descrição> | `YYYYMMDD_HHMM_descricao.sql` |

### Schema resumido

(Cole aqui o `CREATE TABLE` de cada tabela criada por este módulo, ou referencie a migration.)

### RLS Policies

| Policy | Tabela | Operação | Quem pode |
|---|---|---|---|
| `pacientes_familia_all` | `pacientes` | ALL | Família dona do paciente |

---

## 4. Endpoints REST

### `POST /api/v1/<recurso>`

**Autenticação**: obrigatória (Bearer access token).
**Autorização**: perfil `<tipo>`.

**Request body** (Zod schema em `packages/shared/schemas/...`):
```json
{
  "campo1": "...",
  "campo2": 0
}
```

**Response 201**:
```json
{
  "data": { ... }
}
```

**Códigos de erro**:
- `400 VALIDACAO_FALHOU` — body inválido.
- `403 ACESSO_NEGADO` — usuário não é dono do recurso.
- `404 NAO_ENCONTRADO` — recurso não existe.

(Repetir para cada endpoint.)

---

## 5. Arquivos criados/alterados

### Backend
- `modules/plantoes/plantao.service.ts`
- `modules/plantoes/plantao.repository.ts`
- `modules/plantoes/plantao.routes.ts`

### Frontend
- `modules/plantoes/pages/PaginaCriarPlantao.tsx`
- `modules/plantoes/hooks/useCriarPlantao.ts`
- `modules/plantoes/components/FormCriarPlantao.tsx`

### Shared
- `schemas/plantao.ts`

### Migration
- `YYYYMMDD_HHMM_criar_plantoes.sql`

---

## 6. Telas e componentes do frontend

| Rota | Página | Componentes principais |
|---|---|---|
| `/plantoes` | `PaginaListaPlantoes` | `TabelaPlantoes`, `FiltroPlantoes` |
| `/plantoes/novo` | `PaginaCriarPlantao` | `FormCriarPlantao`, `SeletorPaciente` |

---

## 7. Casos de uso end-to-end

### Caso 1: <nome do caso>

**Quem**: <perfil>.
**Pré-condição**: <o que precisa estar pronto antes>.
**Passos**:
1. Usuário acessa /...
2. Preenche ...
3. Clica em ...
**Resultado esperado**: <o que acontece>.

(Repita para os casos principais. Mínimo: caminho feliz + 1 caminho de erro.)

---

## 8. Fluxograma

```text
Família
  ↓
Criar plantão
  ↓
Validação
  ↓
Busca profissionais
  ↓
Profissionais demonstram interesse
  ↓
Família escolhe
  ↓
Plantão agendado
  ↓
Check-in
  ↓
Prontuário
  ↓
Check-out
  ↓
Pagamento
  ↓
Avaliação
```

Adapte o fluxograma ao módulo. Ele deve mostrar decisões, estados e integrações relevantes.

---

## 9. Testes implementados

### Unit
- `src/modules/X/__tests__/X.service.test.ts` — N casos.

### Integração
- `src/modules/X/__tests__/X.controller.test.ts` — N casos.
- Cobre IDOR? Sim/Não.

### E2E
- `e2e/X.spec.ts` — fluxo golden coberto.

Cobertura atual: XX%.

---

## 10. Decisões técnicas (ADR curto)

| Decisão | Por quê | Alternativa considerada |
|---|---|---|
| Usar X em vez de Y | <motivo> | Y |

---

## 11. Impacto em outros módulos

Este módulo impacta:

- [ ] Pacientes
- [ ] Plantões
- [ ] Pagamentos
- [ ] Notificações
- [ ] Financeiro
- [ ] Prontuário

Explique em 1 frase cada impacto marcado.

---

## 12. Decisões tomadas com a cliente

- A família escolhe o profissional.
- Não existe aceite automático.
- Check-in excepcional precisa de autorização.
- Taxa fixa de 15% no MVP.
- Apenas a família inicia negociação.
- Máximo de 3 rodadas.

Inclua apenas decisões aplicáveis ao módulo.

---

## 13. Pendências e limitações conhecidas

- [ ] Pendência 1.
- [ ] Pendência 2.

---

## 14. Dívida técnica

- [ ] Hook muito grande.
- [ ] Repository ainda sem cache.
- [ ] Query pode ser otimizada.

Separe dívida técnica de pendência funcional.

---

## 15. Como validar manualmente (passo a passo)

> Escreva como se a pessoa dona do produto (leiga em programação) fosse seguir. Use linguagem simples.

1. Acesse `http://localhost:5173/login`.
2. Faça login com a conta de família que você cadastrou anteriormente.
3. Clique em "Plantões" no menu lateral.
4. Você deve ver uma tela vazia com o botão "Criar plantão".
5. Clique em "Criar plantão" e preencha:
   - Paciente: selecione "Maria".
   - Data de início: amanhã às 8h.
   - Duração: 8 horas.
   - Modo: "Escala inteligente".
   - Valor: R$ 200.
6. Clique em "Salvar".
7. **O que esperar**: você é redirecionada para a lista de plantões e vê o plantão recém-criado com status `vago`.
8. **Se algo der errado**: verifique o console do navegador (F12) e tire um print.

---

## 16. Checklist funcional

- [ ] Cadastro funcionando
- [ ] Atualização funcionando
- [ ] Exclusão/remoção funcionando, quando aplicável
- [ ] Validação funcionando
- [ ] Mensagens de erro claras
- [ ] Tema claro
- [ ] Tema escuro
- [ ] Mobile
- [ ] Desktop
- [ ] Testado em staging
- [ ] Testado em produção, quando aplicável

---

## 17. Lições aprendidas

- <Ex.: A validação do vídeo obrigatoriamente deve acontecer no backend.>
- <Ex.: Não usar Storage público.>
- <Ex.: React Query resolveu problemas de cache.>
- <Ex.: RLS bloqueou um bug encontrado durante os testes.>

---

## 18. Links úteis

- [PRD](../01-visao-geral.md)
- [Regras de negócio](../02-regras-de-negocio.md)
- [Padrões de código](../05-padroes-de-codigo.md)
- [Banco de dados](../08-banco-de-dados.md)
- [Estratégia de testes](../09-estrategia-de-testes.md)

---

Versão: 1.1 | Última atualização: AAAA-MM-DD
```

---

## 3. Como manter atualizado

- Atualize **enquanto** desenvolve, não no fim. Quando criar uma rota nova, abra a doc e adicione.
- Se mudar a regra de negócio, **atualize 02-regras-de-negocio.md também** e referencie aqui.
- Se mudar a UI, atualize a seção "Telas e componentes".
- Se descobrir limitação, registre em "Pendências".

---

## 4. Quando NÃO documentar

- Quando o módulo está apenas começando e a estrutura ainda muda: documente no fim, antes de fechar o PR.
- Detalhes triviais (nome de classe CSS, ordem de imports): não documente; o código fala por si.

---

## 5. Sinal de doc ruim

Se sua doc cair em qualquer um destes pontos, refaça:

- ❌ Você nunca consultaria essa doc depois.
- ❌ Tem mais "lorem ipsum" e marketing do que conteúdo técnico.
- ❌ O "como validar" tem termos técnicos que a pessoa dona do produto não vai entender.
- ❌ Os endpoints listados não batem com o código.
- ❌ Não tem nenhum exemplo de payload.

---

## 6. Sinal de doc boa

- ✅ A próxima LLM consegue ler e continuar o módulo sem precisar abrir o código.
- ✅ A pessoa dona do produto consegue validar manualmente seguindo a seção 10.
- ✅ A regra de negócio referenciada bate com o código.
- ✅ Os testes listados existem mesmo no repositório.

---

Versão: 1.1 | Última atualização: 2026-07-09
