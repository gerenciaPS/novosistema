# Módulo 15 — Admissão de profissionais da empresa

## Objetivo

Digitalizar a entrevista presencial feita pela administração ou pela supervisora de enfermagem e manter um cadastro empresarial de cuidadores, técnicos e enfermeiros. O cadastro não depende de login, não aparece no marketplace público e pode ser vinculado a uma conta posteriormente sem perder histórico.

## Decisões de produto

- Somente `admin` e `gestor_escala` com cargo `supervisora_enfermagem` acessam o módulo.
- O profissional interno não possui login nesta etapa. `profissionais_empresa.usuario_id` é opcional e reservado para vínculo futuro.
- Foto é opcional e vídeo não é solicitado, pois a validação ocorreu presencialmente.
- O onboarding público em `perfis_profissional` permanece inalterado.
- O wizard possui dez etapas, rascunho, salvamento automático, edição e finalização com validação.
- Nome, CPF válido, nascimento, celular, parecer e consentimento são obrigatórios apenas ao finalizar.
- Saúde, medicamentos, hábitos, religião e dados dos filhos ficam em `entrevistas_admissao_sensiveis`, com RLS própria.
- Anexos ficam no bucket privado `entrevistas-admissao` e são exibidos por URL assinada temporária.

## Modelo de dados

Migration: `20261026160000_admissoes_profissionais_empresa.sql`.

| Tabela | Responsabilidade |
| --- | --- |
| `profissionais_empresa` | Identidade operacional interna, qualificação resumida, status, vínculo e futura conta. |
| `entrevistas_admissao` | Rascunho/ficha, respostas comuns, parecer, consentimento e controle de versão. |
| `entrevistas_admissao_sensiveis` | Respostas sensíveis isoladas. |
| `referencias_candidato` | Referências profissionais informadas. |
| `anexos_entrevista` | Metadados de fotos e documentos privados. |
| `historico_entrevistas` | Auditoria imutável de criação, salvamento e finalização. |

O CPF é exclusivo entre `profissionais_empresa` e `cpfs_usuarios`. A gravação usa trava transacional para reduzir corrida de cadastros concorrentes.

## API

- `GET /api/v1/admissoes/acesso`
- `GET /api/v1/admissoes/entrevistadores`
- `GET /api/v1/admissoes/profissionais`
- `POST /api/v1/admissoes/entrevistas`
- `GET /api/v1/admissoes/entrevistas/:entrevistaId`
- `PATCH /api/v1/admissoes/entrevistas/:entrevistaId`
- `POST /api/v1/admissoes/entrevistas/:entrevistaId/finalizar`
- `POST /api/v1/admissoes/entrevistas/:entrevistaId/upload-url`
- `POST /api/v1/admissoes/entrevistas/:entrevistaId/anexos`

## Telas

- `/empresa/profissionais`: lista, pesquisa e filtros por status/categoria/qualificação.
- `/empresa/profissionais/nova-entrevista`: nova entrevista em dez etapas.
- `/empresa/entrevistas/:entrevistaId/editar`: continuação de rascunho ou edição.
- `/empresa/entrevistas/:entrevistaId`: ficha completa, anexos e geração de PDF.

## Integração com Gestão de Escala

Os profissionais aprovados ficam na entidade empresarial desde já. A atribuição direta a plantões sem login deverá usar uma referência não destrutiva a `profissionais_empresa`, preservando `plantoes.profissional_id` para contas autenticadas. Esse vínculo operacional será aplicado em migration própria quando o fluxo de presença/prontuário para profissionais sem login for definido; não se simula um usuário em `auth.users`.

## Testes mínimos

- Rascunho incompleto é aceito.
- Finalização incompleta é rejeitada.
- Finalização sem foto, vídeo ou login é aceita quando os campos essenciais estão completos.
- Filtros booleanos da URL interpretam `false` corretamente.
- Família, cuidador e gestor comum recebem acesso negado pelo backend/RLS.

Status: 🟡 em homologação local.

