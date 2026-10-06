# Módulo 02 — Cadastros e perfis

> Status: 🟡 Pronto tecnicamente — validação da dona do produto pendente
> Última atualização: 2026-07-27

---

## 1. Objetivo

Completar o cadastro do usuário com **todos os dados** necessários para operar: perfil da família ou do profissional (em 4 variações). Sem perfil completo, o usuário não consegue criar plantões nem aparecer na busca.

---

## 2. Regras de negócio aplicáveis

- Família: perfil obrigatório + pelo menos 1 paciente (módulo 3) — [02-regras-de-negocio.md §2](../02-regras-de-negocio.md#2-onboarding-obrigatório).
- O cadastro profissional começa pela distinção entre **profissional do cuidado/plantão** e
  **profissional assistente/equipe multidisciplinar**.
- Profissional: foto ao vivo + vídeo de apresentação + documentos obrigatórios.
- Profissional com perfil incompleto **não aparece na busca** e não opera na modalidade escolhida
  (validação no backend, não só no front).
- Somente cuidador, técnico de enfermagem e enfermeiro configuram disponibilidade e participam de
  plantões regulares. Assistentes não recebem campos nem permissões de escala.
- Validação de CPF (algoritmo + unicidade no sistema).
- Foto ao vivo pode ser usada como referência para validações futuras de identidade, como check-in, sem substituir outras autenticações.

---

## 3. Modelo de dados

| Tabela                    | Descrição                                                   | Migration                                           |
| ------------------------- | ----------------------------------------------------------- | --------------------------------------------------- |
| `cpfs_usuarios`           | Registro central que garante CPF único entre tipos de conta | `20260714143000_criar_perfis.sql`                   |
| `perfis_familia`          | Dados da família                                            | `20260714143000_criar_perfis.sql`                   |
| `perfis_profissional`     | Base progressiva do profissional                            | `20260714143000_criar_perfis.sql`                   |
| `documentos_profissional` | Documentos privados e estado de aprovação                   | `20260714200000_midias_profissionais.sql`           |
| `perfis_profissional`     | Categoria, profissão, conselho e histórico segmentado       | `20260714213000_segmentar_perfis_profissionais.sql` |

As quatro tabelas usam RLS. `authenticated` pode ler somente o próprio perfil e os próprios
documentos; `anon` não recebe acesso. A migration
`20260727230000_endurecer_perfis_rls.sql` expõe RPCs autenticadas de escopo pessoal, que derivam o
usuário de `auth.uid()` e mantêm CPF, perfil e estado do usuário na mesma transação. Assim, nenhuma
rota comum do onboarding depende de `service_role`. Os dados profissionais mantêm
`perfil_completo=false` até a entrega das mídias e dos documentos.

A migration `20260714200000_midias_profissionais.sql` cria os buckets privados, registra os
documentos e confirma cada objeto no Storage antes de recalcular `perfil_completo`.

A migration de endurecimento também limita leitura e criação de objetos no Storage à pasta
`{auth.uid()}/...`. A confirmação de mídia recebe o path, mas a RPC o compara novamente com o JWT
antes de chamar a operação transacional interna.

A migration `20260714213000_segmentar_perfis_profissionais.sql` separa as modalidades, acrescenta
profissão, dados completos do conselho, formação, histórico, casos clínicos, referências e modo de
trabalho. A função transacional também impede combinações incompatíveis entre a conta e a categoria.

### Campos obrigatórios — Família

- nome_completo, cpf, rg, data_nascimento, telefone
- cep, logradouro, numero, complemento (opcional), bairro, cidade, uf
- nome_pai, nome_mae
- contato_emergencia_1_nome, contato_emergencia_1_telefone
- contato_emergencia_2_nome, contato_emergencia_2_telefone
- como_ficou_sabendo (dropdown)

### Campos obrigatórios — Profissional (todos os tipos)

- nome_completo, cpf, rg, data_nascimento, telefone
- endereço completo
- categoria de atuação e profissão
- formação, tempo e descrição da experiência profissional
- referências profissionais com telefone e email opcional
- descrição do perfil e modo de trabalho
- foto_url (captura ao vivo)
- video_apresentacao_url
- documentos de identidade e comprovante de endereço

### Específico por tipo de profissional

- **Cuidador**: formação, cursos, certificados, locais de trabalho, casos clínicos e referências; sem
  exigência de COREN.
- **Técnico de Enfermagem**: número, UF, categoria, situação e validade do COREN quando aplicável.
- **Enfermeiro**: número, UF, categoria, situação e validade do COREN, além de especializações.
- **Profissional Assistente**: profissão/especialidade e registro do conselho aplicável (CRM,
  CREFITO, CRP, CRN, CREFONO ou outro). Gerontólogo e outros casos sem conselho podem marcar
  "não se aplica".
- **Somente plantão**: valor por hora ou plantão, raio de atuação e disponibilidade por dia/horário.

---

## 4. Endpoints REST

| Método | Rota                               | Descrição                                                     |
| ------ | ---------------------------------- | ------------------------------------------------------------- |
| GET    | `/api/v1/perfil`                   | Retorna apenas o perfil do usuário autenticado — implementado |
| POST   | `/api/v1/perfil/familia`           | Cria/atualiza perfil de família — implementado                |
| POST   | `/api/v1/perfil/profissional`      | Cria/atualiza dados profissionais — implementado              |
| POST   | `/api/v1/perfil/midias/upload-url` | Gera token de upload assinado — implementado                  |
| POST   | `/api/v1/perfil/midias/confirmar`  | Confirma existência e recalcula o perfil — implementado       |
| GET    | `/api/v1/perfil/status`            | Retorna estado e próxima etapa do onboarding — implementado   |

Validação Zod em todos os endpoints.

---

## 5. Telas e componentes do frontend

| Rota                   | Página                   | Componentes                                                  |
| ---------------------- | ------------------------ | ------------------------------------------------------------ |
| `/perfil/completar`    | `PerfilOnboardingPage`   | Direciona o fluxo conforme o tipo da conta — implementado    |
| `/perfil/familia`      | Incorporada ao wizard    | Dados pessoais, endereço e contatos — implementado           |
| `/perfil/profissional` | `PerfilProfissionalPage` | Wizard em 5 etapas, segmentado por modalidade — implementado |
| `/perfil/completar`    | `ProfessionalMediaFlow`  | Foto ao vivo, vídeo e documentos privados — implementado     |

---

## 6. Casos de uso

### Caso 1: Família completa perfil

1. Após login, se `perfil_completo=false`, redireciona para `/perfil/completar`.
2. Wizard em 3 passos: dados pessoais → endereço → contatos de emergência.
3. Ao final, `perfil_completo=true`, redireciona para "Cadastrar primeiro paciente" (módulo 3).

### Caso 2: Profissional completa perfil (cuidador)

1. Após login, redireciona para `/perfil/completar`.
2. Wizard de dados em 5 passos: atuação profissional → dados pessoais → endereço → formação e
   experiência → perfil e disponibilidade.
3. Após salvar os dados, segue com foto ao vivo → vídeo → documentos.
4. Somente após essas pendências, `perfil_completo=true` e o profissional pode aparecer na busca.

### Caso 3: Profissional tenta operar com perfil incompleto

1. Profissional sem foto/vídeo tenta criar plantão.
2. Backend retorna `403 PERFIL_INCOMPLETO` com lista do que falta.

### Caso 4: Profissional assistente completa perfil

1. A primeira etapa informa que a conta pertence à equipe multidisciplinar e não participa de
   plantões regulares.
2. A pessoa escolhe a profissão e a especialidade; o conselho aplicável é sugerido.
3. Registro e UF são obrigatórios quando há conselho profissional.
4. A etapa final não exibe valor, raio ou disponibilidade de plantão.

---

## 7. Testes

### Unit

- Validação e normalização de CPF — implementada.
- Regras dos quatro perfis profissionais, preços e disponibilidade — implementadas.
- Conversão dos campos do formulário por tipo profissional — implementada.
- Regras de conselho por profissão e exclusão de disponibilidade para assistentes — implementadas.

### Integração

- Rotas de status, perfil familiar e perfil profissional — implementadas.
- Upload de foto/vídeo/documentos: tamanho, tipo e duração — implementado.
- `GET /perfil/status` reflete estado real.
- Profissional incompleto **não aparece** em `/profissionais/buscar`.

### E2E

- Wizard familiar bloqueia avanço sem os dados válidos — teste de componente implementado.
- Playwright local conclui o perfil familiar nas três etapas, renova a sessão por cookie seguro e
  confirma a chegada ao painel em viewport móvel de 412 px; a conta temporária é removida ao final.
- Regressão do wizard garante que a troca de `Continuar` para `Concluir` não submeta a etapa seguinte
  antes da hora e que erros futuros não sejam anunciados prematuramente.
- Playwright local conclui também o wizard do cuidador em cinco etapas, envia foto, vídeo e três
  documentos por tickets assinados reais, zera as pendências, renova a sessão e libera o painel.
- Rótulos e textos de ajuda dos campos de apresentação foram separados com `aria-describedby`,
  preservando nomes acessíveis estáveis para leitores de tela.
- Fluxo remoto validado em 2026-07-14 com duas contas temporárias: autenticação, salvamento
  atômico, leitura por ownership, status concluído, persistência e bloqueio de CPF duplicado. As
  contas foram removidas após o teste.
- Persistência profissional remota validada com conta temporária: gravação e leitura por ownership,
  manutenção de `perfil_completo=false`, recusa de tipo incompatível (`403`) e CPF duplicado (`409`).
  As contas foram removidas após o teste.
- Fluxo remoto de Storage validado em 2026-07-14: cinco arquivos enviados com tokens assinados,
  confirmação de existência no banco, pendências zeradas e `perfil_completo=true`. Conta e objetos
  temporários foram removidos após o teste.
- Segmentação remota validada em 2026-07-14 com conta temporária de psicólogo: perfil salvo como
  `assistente`, `participaPlantoes=false` e sem disponibilidade. A conta foi removida após o teste.
- Smoke local reproduzível em 2026-07-27: perfil familiar e profissional salvos com JWT, cinco
  objetos enviados por tickets assinados, pendências zeradas e bloqueio de leitura cruzada entre as
  contas pelas políticas RLS. Usuários e objetos sintéticos são removidos ao final.

---

## 8. Decisões técnicas

| Decisão                                     | Por quê                                       |
| ------------------------------------------- | --------------------------------------------- |
| Captura ao vivo (câmera)                    | Evita upload de fotos antigas ou de terceiros |
| Validação backend obrigatória               | Lição #4.3 do projeto antigo                  |
| Wizard multi-step                           | UX melhor que um formulário gigante           |
| Especialidade separada para "assistente"    | Fisio/fono/psico/TO têm conselhos diferentes  |
| Categoria de atuação explícita              | Impede assistentes de entrarem em escalas     |
| Conselho condicionado à profissão           | Evita exigir COREN ou conselho incorreto      |
| RPCs “meu perfil” derivadas de `auth.uid()` | Impedem escolher outro usuário no payload     |
| Pasta de Storage vinculada ao JWT           | Bloqueia upload e leitura cruzada de mídias   |

---

## 9. Pendências

- [x] Migration das bases familiar e profissional, com CPF único global e RLS.
- [x] Backend e wizard de onboarding familiar.
- [x] Backend, wizard de dados e regras específicas dos quatro perfis profissionais.
- [x] Separação explícita entre plantão e equipe multidisciplinar, com campos condicionais.
- [x] Storage privado, foto ao vivo, vídeo e documentos profissionais.
- [x] Auto-aprovação de documentos no MVP, mantendo estrutura para revisão futura.
- [ ] Validação externa de COREN/CREFITO (futuro).
- [ ] Pré-validação biométrica via vídeo (futuro).

---

## 10. Como validar manualmente

1. Crie uma conta de família (módulo 1).
2. Após verificar email e fazer login, você é redirecionada para `/perfil/completar`.
3. Preencha o wizard de família com dados de teste (use CPF válido — gerador online ajuda).
4. Ao fim, você vê "Perfil completo" e é redirecionada para "Cadastrar paciente" (módulo 3).
5. Repita criando uma conta profissional de cada tipo. A primeira etapa deve identificar claramente
   se o perfil participa de plantões ou integra a equipe multidisciplinar.
6. Confirme que técnico/enfermeiro recebem os campos completos do COREN e cuidador não.
7. Confirme que assistentes escolhem profissão/especialidade e não recebem disponibilidade de plantão.
8. Permita câmera e microfone, capture a foto e grave um vídeo entre 1 e 3 minutos.
9. Envie RG/CNH frente e verso, comprovante de endereço e registro do conselho quando aplicável.
10. Confirme que o perfil só muda para completo depois de todas as pendências.

---

## 11. Links úteis

- [Regras de negócio](../02-regras-de-negocio.md#2-onboarding-obrigatório)
- [Banco de dados](../08-banco-de-dados.md#42-perfis_familia)
- [Storage de fotos/vídeos](../12-integracoes-externas.md#3-supabase-storage)

---

Versão: 1.7 | Última atualização: 2026-07-29

## Correções de regressão — 29/09/2026

O E2E de cadastro profissional foi atualizado para abrir “Verificação e documentos” depois de recarregar o perfil completo. A edição dos dados continua disponível. A conversão de perfil para formulário foi dividida em grupos menores; testes de ida e volta verificam que cuidador, técnico, enfermeiro e assistente preservam os dados ao reabrir e salvar.

Em 05/10/2026, o E2E passou a aguardar e validar a resposta HTTP do salvamento antes de verificar a tela de documentos. A consulta de coordenadas tem prazo de até 8 segundos; a asserção visual padrão de 5 segundos podia falhar enquanto o salvamento ainda estava em andamento. O prazo dessa requisição no teste é de 20 segundos, e respostas diferentes de HTTP 200 continuam reprovando o cenário.

## Verificação documental administrativa — 06/10/2026

- Documento enviado passa para `em_analise`; upload não equivale mais a aprovação.
- A fila `/administracao/verificacoes` é exclusiva do administrador e usa links privados com validade curta para abrir os arquivos.
- O administrador aprova ou rejeita cada documento. Rejeição exige motivo e gera aviso ao profissional.
- Reenvio de arquivo aprovado reinicia a análise, limpa a decisão anterior e retira o perfil da busca até nova aprovação.
- O perfil profissional só fica completo quando foto e vídeo existem e todos os documentos obrigatórios estão `aprovado`. Cuidador não precisa de registro de conselho; profissões com conselho precisam.
- Documentos que já estavam legitimamente liberados como `auto_aprovado` foram migrados para `aprovado`, sem retirar perfis existentes da busca.
- O backend e a função do banco validam o papel administrativo; esconder o botão no frontend não é a barreira de segurança.
