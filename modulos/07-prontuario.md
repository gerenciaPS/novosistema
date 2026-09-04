# Módulo 07 — Prontuário eletrônico

> Status: 🟡 Em validação — persistência JWT/RLS, smoke e fluxo Playwright aprovados
> Última atualização: 2026-07-29

---

## 1. Objetivo

Registrar de forma estruturada o cuidado prestado em cada plantão. Três tipos (companhia, AVDs, intensivo) + variação pediátrica. Garante continuidade assistencial e serve de base para passagem de plantão.

---

## 2. Regras de negócio aplicáveis

Ver [02-regras-de-negocio.md §6](../02-regras-de-negocio.md#6-prontuário-eletrônico).

- Tipo de prontuário definido pelo paciente; profissional preenche o tipo correspondente.
- **Tipo 1 (Companhia)**: estado geral, segurança, AVDs, atividades.
- **Tipo 2 (AVDs)**: + mobilidade, medicações tabela, sinais vitais, sono.
- **Tipo 3 (Intensivo)**: + dispositivos, procedimentos, sinais vitais OBRIGATÓRIOS, conduta clínica.
- Variação pediátrica: linguagem adaptada e alertas (febre, desidratação) se paciente < 18.
- Assinatura digital obrigatória (PIN do profissional).
- Família visualiza histórico; equipe externa via link único.
- Prontuário só abre após check-in válido.
- Prontuário só fica editável durante plantão ativo.
- Check-out finaliza/bloqueia edição comum do prontuário.

---

## 3. Modelo de dados

Implementação incremental: a tabela `prontuarios_minimos`, criada no Módulo 6 e aberta
atomicamente no check-in, foi mantida como base do prontuário para não duplicar registros. A
migration `20260721190000_prontuario_completo.sql` acrescenta tipo, variação pediátrica, estado de
completude e assinatura, além das quatro tabelas estruturadas abaixo.

```sql
CREATE TABLE prontuarios_minimos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plantao_id UUID UNIQUE NOT NULL REFERENCES plantoes(id),
  paciente_id UUID NOT NULL REFERENCES pacientes(id),
  profissional_id UUID NOT NULL REFERENCES usuarios(id),
  tipo VARCHAR(10) NOT NULL CHECK (tipo IN ('tipo1','tipo2','tipo3')),
  status VARCHAR(20) NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','finalizado')),
  variacao_pediatrica BOOLEAN NOT NULL DEFAULT FALSE,
  assinatura_hash VARCHAR(64),
  assinado_em TIMESTAMPTZ,
  finalizado_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE prontuarios_tipo1 (
  prontuario_id UUID PRIMARY KEY REFERENCES prontuarios(id) ON DELETE CASCADE,
  estado_geral TEXT NOT NULL,
  nivel_consciencia VARCHAR(50),
  humor VARCHAR(50),
  seguranca_ambiente JSONB,           -- checklist
  risco_queda VARCHAR(20),
  avds JSONB,                          -- alimentação, banho, medicação
  atividades_realizadas TEXT,
  intercorrencias TEXT,
  confirmacao_tecnica BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE prontuarios_tipo2 (
  prontuario_id UUID PRIMARY KEY REFERENCES prontuarios(id) ON DELETE CASCADE,
  estado_geral_inicial TEXT NOT NULL,
  mobilidade VARCHAR(50),
  higiene JSONB,
  conforto JSONB,
  integridade_pele TEXT,
  alimentacao_hidratacao JSONB,
  medicacoes JSONB,                    -- array: { medicamento, dose, horario, via }
  eliminacoes JSONB,
  sinais_vitais JSONB,                 -- PA, FC, FR, T, SatO2
  sono TEXT,
  intercorrencias TEXT,
  orientacoes_proximo_plantao TEXT
);

CREATE TABLE prontuarios_tipo3 (
  prontuario_id UUID PRIMARY KEY REFERENCES prontuarios(id) ON DELETE CASCADE,
  estado_clinico TEXT NOT NULL,
  suporte_vital JSONB,
  dispositivos JSONB,                  -- ventilação, oxigênio, traqueostomia, sonda
  procedimentos JSONB,                 -- aspiração, curativos, medicação EV/IM/SC, glicemia
  -- Sinais vitais obrigatórios:
  pa_sistolica INT NOT NULL,
  pa_diastolica INT NOT NULL,
  fc INT NOT NULL,
  fr INT NOT NULL,
  temperatura NUMERIC(3,1) NOT NULL,
  saturacao_o2 INT NOT NULL,
  glicemia INT NOT NULL,
  nutricao TEXT,
  eliminacoes JSONB,
  integridade_pele TEXT,
  intercorrencias_criticas TEXT,
  conduta_clinica TEXT,
  comunicacao_medico TEXT
);

CREATE TABLE prontuarios_pediatricos (
  prontuario_id UUID PRIMARY KEY REFERENCES prontuarios(id) ON DELETE CASCADE,
  orientacoes_responsavel TEXT,
  alertas_pediatricos JSONB,           -- febre, desidratação, etc.
  materiais_educativos JSONB           -- referências usadas
);

CREATE TABLE acessos_externos_prontuario (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id UUID NOT NULL REFERENCES pacientes(id),
  email VARCHAR(200) NOT NULL,
  nome VARCHAR(200) NOT NULL,
  tipo_profissional VARCHAR(50),       -- médico, fisio, fono, etc.
  permissoes VARCHAR(20) NOT NULL CHECK (permissoes IN ('leitura','leitura_orientacoes','leitura_edicao')),
  token_hash VARCHAR(64) UNIQUE NOT NULL,
  expira_em TIMESTAMPTZ NOT NULL,
  revogado_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Tabela de auditoria de acessos a prontuário (LGPD): `auditoria_acessos`.

Os anexos ficam em `anexos_prontuario`, ligados à base `prontuarios_minimos`, e no bucket privado
`documentos-paciente`. Cada item guarda categoria, nome original validado, MIME, tamanho, descrição,
path e autor. A leitura é restrita à família e ao profissional participante; inclusão e remoção
ocorrem apenas pelo profissional alocado durante o plantão ativo.

`templates_prontuario_paciente` mantém uma configuração por paciente com nome, orientações,
atividades sugeridas e até 20 campos adicionais. Ao abrir o prontuário, um trigger copia a versão
vigente para `template_snapshot`; as respostas ficam em `respostas_campos_template`, preservando o
contexto histórico mesmo se a família editar ou remover o template depois.

---

## 4. Endpoints REST

| Método | Rota                                        | Descrição                                 |
| ------ | ------------------------------------------- | ----------------------------------------- |
| GET    | `/api/v1/plantoes/:id/prontuario`           | Carrega o prontuário aberto pelo check-in |
| PUT    | `/api/v1/plantoes/:id/prontuario`           | Valida e salva o rascunho estruturado     |
| POST   | `/api/v1/plantoes/:id/checkout`             | Assina com PIN e finaliza atomicamente    |
| GET    | `/api/v1/pacientes/:id/prontuarios`         | Histórico do paciente                     |
| GET    | `/api/v1/prontuarios/:id`                   | Detalhe                                   |
| GET    | `/api/v1/prontuarios/:id/anexos`            | Lista anexos com URLs assinadas           |
| POST   | `/api/v1/prontuarios/:id/anexos/upload-url` | Gera ticket privado de upload             |
| POST   | `/api/v1/prontuarios/:id/anexos/confirmar`  | Confirma e vincula o arquivo              |
| DELETE | `/api/v1/prontuarios/:id/anexos/:anexoId`   | Remove durante o plantão ativo            |
| GET    | `/api/v1/pacientes/:id/template-prontuario` | Consulta o template familiar              |
| PUT    | `/api/v1/pacientes/:id/template-prontuario` | Cria ou atualiza o template               |
| DELETE | `/api/v1/pacientes/:id/template-prontuario` | Remove para prontuários futuros           |

---

## 5. Telas e componentes

| Rota                        | Página                                     |
| --------------------------- | ------------------------------------------ |
| `/plantoes/:id/prontuario`  | `PaginaProntuario` (variantes por tipo)    |
| `/pacientes/:id/historico`  | `PaginaHistoricoProntuarios`               |
| `/acesso-externo?token=...` | `PaginaAcessoExterno` (sem login completo) |

Componentes:

- `FormProntuarioTipo1`, `FormProntuarioTipo2`, `FormProntuarioTipo3`.
- `CamposSinaisVitais` reutilizável.
- `TabelaMedicacoes` (adicionar/remover).
- `ChecklistSeguranca`.
- `AlertasPediatricos`.
- `AssinaturaDigital` (campo PIN, salva hash + timestamp).
- `ProntuarioAttachmentsPanel` (foto clínica, gráfico de sinais e documento privado).
- `ProntuarioTemplateManager` (orientações, atividades e campos adicionais da família).

---

## 6. Casos de uso

### Caso 1: Profissional preenche prontuário Tipo 2

1. Plantão em andamento, profissional vai em `/plantoes/:id/prontuario`.
2. Sistema carrega formulário do Tipo 2 (definido pelo paciente).
3. Preenche progressivamente (autosave a cada 30s).
4. Antes do checkout, assina com PIN.
5. Prontuário fica imutável após assinatura.

### Caso 2: Família visualiza histórico

1. `/pacientes/:id/historico` lista prontuários cronológicos.
2. Cada item expande com detalhes.

O acesso externo por link único e senha temporária foi entregue no Módulo 12, com expiração,
revogação, escopo de permissão e auditoria.

---

## 7. Testes

- Unit: validação de campos obrigatórios por tipo, alertas pediátricos.
- Integração: criar/editar/assinar; imutabilidade após assinatura; acesso externo expirado retorna 403.
- E2E: profissional preenche Tipo 1, Tipo 2, Tipo 3, com pediatria.
- Integração/UI: ticket, confirmação, listagem, remoção, formatos seguros e modo somente leitura.
- Smoke real: upload no Storage, URL assinada familiar, bloqueio de exclusão cruzada e
  imutabilidade após check-out.
- Template: RLS familiar, snapshot no check-in, resposta profissional e bloqueio de campo obrigatório.

---

## 8. Decisões técnicas

| Decisão                              | Por quê                                                       |
| ------------------------------------ | ------------------------------------------------------------- |
| Uma tabela base + 3 tabelas filhas   | Cada tipo tem campos distintos; FK garante integridade        |
| Sinais vitais como colunas em Tipo 3 | Validação NOT NULL no schema                                  |
| Autosave em rascunho                 | Plantão longo, não perder dados                               |
| Imutabilidade após assinatura        | Compliance e auditoria                                        |
| PDF gerado no navegador autenticado  | Evita criar cópias clínicas adicionais no backend ou storage  |
| Anexos em bucket privado             | Evidência clínica nunca recebe URL pública                    |
| Confirmação por RPC autenticada      | Valida ator, plantão ativo, path, metadados e limite de itens |
| Imutabilidade após check-out         | Preserva a integridade do registro clínico finalizado         |
| Snapshot do template no check-in     | Edições futuras não reescrevem o contexto do atendimento      |
| Obrigatoriedade repetida no banco    | Campo familiar obrigatório não pode ser contornado pela API   |

---

## 9. Pendências

- [ ] Validação manual da pessoa dona do produto no navegador.
- [x] Acesso externo por link único (Módulo 12).
- [x] Templates de prontuário customizáveis pela família.
- [x] Exportação PDF do prontuário.
- [x] Anexos (foto de pele, gráfico de sinais).
- [ ] Resumo automático via IA (futuro).

---

## 10. Como validar manualmente

1. Como profissional, abra plantão em andamento.
2. Vá em `/plantoes/:id/prontuario`. Confira que o formulário corresponde ao tipo do paciente.
3. Preencha campos obrigatórios. Sistema impede checkout se faltar algo.
4. Assine com PIN. Plantão pode ser finalizado.
5. Como família, vá em `/pacientes/:id/historico` e visualize o prontuário recém-criado.
6. Confirme que o histórico mostra data, profissional, situação e resumo do registro.
7. Abra um prontuário autorizado e clique em `Baixar PDF`; confira identificação, conteúdo
   clínico, assinatura, paginação e aviso de confidencialidade.
8. Durante o plantão ativo, adicione uma foto JPEG/PNG/WebP ou PDF de até 5 MB, escolha a categoria
   e confira a miniatura ou o link; remova um item antes do check-out.
9. Após o check-out, confirme que os anexos continuam visíveis para família e profissional, mas os
   controles de inclusão e remoção desaparecem.
10. No detalhe do paciente, configure orientações, atividades e um campo obrigatório; faça check-in,
    altere o template e confirme que o prontuário aberto conserva a versão anterior.
11. Tente finalizar sem responder o campo adicional e confirme o bloqueio; responda, salve e finalize.

## 10.1 Implementado e endurecido até 2026-07-27

- Migration com tabelas por tipo, variação pediátrica, RLS de leitura por participantes e trigger
  que impede a finalização de prontuário incompleto.
- Contratos Zod discriminados para os três tipos, medicações, sinais vitais e pediatria.
- Backend com leitura por plantão/ID, salvamento restrito ao profissional durante o plantão ativo e
  histórico restrito à família proprietária do cliente assistido.
- Tela responsiva com formulários Tipo 1, Tipo 2 e Tipo 3, tabela dinâmica de medicações, sinais
  vitais, alertas pediátricos e indicador de prontidão para check-out.
- Assinatura com PIN reutiliza o fluxo transacional e o hash `scrypt` do Módulo 6; o check-out
  bloqueia definitivamente a edição comum.
- Histórico familiar acessível pelo cadastro do cliente assistido.
- Serviços de rota usam o JWT real com RLS; as tabelas estruturadas aceitam escrita apenas do
  profissional alocado, durante plantão ativo, no prontuário ainda em rascunho.
- Nome visível do profissional é obtido por RPC mínima, sem abrir dados cadastrais privados.
- Smoke local reproduzível cobre preenchimento estruturado Tipo 1 pelo profissional, histórico
  pela família e finalização pelo check-out.
- Exportação PDF client-side disponível para qualquer participante autorizado pela leitura RLS,
  contendo identificação, datas de assinatura, resumo, campos dos três tipos, medicações, sinais
  vitais e variação pediátrica. A biblioteca de geração é carregada apenas ao solicitar o arquivo.
- PDF real de três páginas A4 renderizado e inspecionado visualmente, com acentuação, quebra de
  texto, cabeçalhos, rodapés, numeração e aviso de confidencialidade aprovados.
- Migrations `20260728080000_anexos_prontuario.sql` e
  `20260728081000_restringir_leitura_anexos_storage.sql` criam tabela, bucket privado, RPCs
  autenticadas, limite de 10 arquivos, validação dos metadados reais e leitura somente após a
  confirmação do vínculo.
- Interface responsiva exibe miniaturas, documentos, descrição, tamanho e link temporário; aceita
  somente JPEG, PNG, WebP e PDF de até 5 MB.
- Smoke local comprovou leitura familiar, bloqueio de alteração cruzada e imutabilidade após a
  assinatura/check-out.
- Migration `20260728170000_templates_prontuario_paciente.sql` adiciona um template familiar por
  paciente, snapshot imutável no check-in e respostas vinculadas ao prontuário.
- Backend e banco exigem o preenchimento dos campos adicionais obrigatórios antes da finalização;
  o profissional não pode consultar nem alterar diretamente o template familiar.
- Família configura orientações, atividades e até 20 campos adicionais no detalhe do paciente; o
  profissional visualiza e responde a versão capturada no atendimento.
- A exportação PDF inclui o nome, as orientações, as atividades e as respostas do template
  histórico, sem depender da configuração familiar atual.
- Smoke local cobre RLS, snapshot após edição, bloqueio de check-out e preenchimento obrigatório.
- Suíte completa com 263 testes (54 shared, 137 backend e 72 frontend), lint, typecheck, builds e
  smoke local aprovados.
- Playwright móvel preenche os campos essenciais do Tipo 2 durante o plantão ativo, confirma o selo
  “Pronto para finalizar”, aprova a tela no Axe e comprova que o checkout finaliza e torna o
  prontuário completo, assinado e imutável.

---

## 11. Links úteis

- [Regras §6](../02-regras-de-negocio.md#6-prontuário-eletrônico)
- [Banco §4.8](../08-banco-de-dados.md#48-prontuarios)
- [Segurança - LGPD](../07-seguranca.md#10-lgpd)

---

Versão: 1.7 | Última atualização: 2026-07-29
