# Módulo 03 — Pacientes (cliente assistido)

> Status: 🟡 Pronto tecnicamente — validação da dona do produto pendente
> Última atualização: 2026-07-29

---

## 1. Objetivo

Permitir que a família cadastre, edite e gerencie os pacientes (clientes assistidos) que vão receber cuidado. Cada paciente fica vinculado à família que o cadastrou.

---

## 2. Regras de negócio aplicáveis

Ver [02-regras-de-negocio.md §3](../02-regras-de-negocio.md#3-paciente--cliente-assistido).

- Família **precisa** ter pelo menos 1 paciente para operar.
- Campos obrigatórios: nome, CPF, RG, data nascimento, sexo, endereço, motivo do cuidado, responsável, parentesco, 1 contato emergência.
- Sexo deve usar `masculino`, `feminino` ou `nao_informado`.
- Endereço deve armazenar latitude/longitude para busca e check-in, evitando geocodificação repetida.
- Campos opcionais: diagnóstico (fallback "Não especificado"), peso, altura, plano de saúde, alergias, medicamentos em uso.
- IMC calculado automaticamente quando peso + altura informados.
- Tipo de prontuário (1/2/3) sugerido com base em dados clínicos; família pode override.

---

## 3. Modelo de dados

```sql
CREATE TABLE pacientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  familia_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nome_completo VARCHAR(200) NOT NULL,
  cpf VARCHAR(11) NOT NULL UNIQUE,
  rg VARCHAR(20),
  data_nascimento DATE NOT NULL,
  sexo VARCHAR(15) NOT NULL CHECK (sexo IN ('masculino','feminino','nao_informado')),

  cep VARCHAR(8) NOT NULL,
  logradouro VARCHAR(200) NOT NULL,
  numero VARCHAR(10) NOT NULL,
  complemento VARCHAR(100),
  bairro VARCHAR(100) NOT NULL,
  cidade VARCHAR(100) NOT NULL,
  uf VARCHAR(2) NOT NULL,
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),

  motivo_cuidado TEXT NOT NULL,
  diagnostico TEXT,

  peso NUMERIC(5,2),
  altura NUMERIC(4,2),
  imc NUMERIC(4,2) GENERATED ALWAYS AS (
    CASE WHEN peso IS NOT NULL AND altura IS NOT NULL AND altura > 0
    THEN peso / (altura * altura) END
  ) STORED,

  plano_saude VARCHAR(100),
  medico_assistente VARCHAR(200),
  alergias TEXT,
  medicamentos_uso TEXT,

  responsavel_nome VARCHAR(200) NOT NULL,
  responsavel_parentesco VARCHAR(50) NOT NULL,
  contato_emergencia_1_nome VARCHAR(200) NOT NULL,
  contato_emergencia_1_telefone VARCHAR(20) NOT NULL,
  contato_emergencia_2_nome VARCHAR(200),
  contato_emergencia_2_telefone VARCHAR(20),

  tipo_prontuario VARCHAR(10) CHECK (tipo_prontuario IN ('tipo1','tipo2','tipo3')),
  foto_url TEXT,

  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  deletado_em TIMESTAMPTZ
);

ALTER TABLE pacientes ENABLE ROW LEVEL SECURITY;
-- Policies em 07-seguranca.md §3.3
```

O histórico longitudinal fica em `medicoes_paciente`, com uma medição por paciente e data,
ao menos peso ou altura preenchido e exclusão em cascata. A tabela tem RLS próprio: somente a
família dona de um paciente ativo pode listar, registrar ou excluir suas medições.

---

## 4. Endpoints REST

| Método | Rota                                             | Descrição                                 |
| ------ | ------------------------------------------------ | ----------------------------------------- |
| POST   | `/api/v1/pacientes`                              | Cria paciente                             |
| GET    | `/api/v1/pacientes`                              | Lista pacientes da família                |
| GET    | `/api/v1/pacientes/:id`                          | Detalha paciente                          |
| PATCH  | `/api/v1/pacientes/:id`                          | Atualiza                                  |
| DELETE | `/api/v1/pacientes/:id`                          | Soft delete                               |
| POST   | `/api/v1/pacientes/:id/foto/upload-url`          | Gera ticket privado para foto             |
| POST   | `/api/v1/pacientes/:id/foto/confirmar`           | Confirma a foto enviada                   |
| DELETE | `/api/v1/pacientes/:id/foto`                     | Remove a foto                             |
| GET    | `/api/v1/pacientes/:id/medicoes`                 | Lista o histórico de medições             |
| POST   | `/api/v1/pacientes/:id/medicoes`                 | Registra peso e/ou altura                 |
| DELETE | `/api/v1/pacientes/:id/medicoes/:medicaoId`      | Exclui uma medição pelo identificador     |
| GET    | `/api/v1/pacientes-transferencias`               | Lista transferências recebidas/enviadas   |
| POST   | `/api/v1/pacientes/:id/transferencias`           | Solicita transferência para outra família |
| POST   | `/api/v1/pacientes-transferencias/:id/responder` | Destino aceita ou recusa                  |
| POST   | `/api/v1/pacientes-transferencias/:id/cancelar`  | Origem cancela solicitação pendente       |

Em todos, validar ownership (`familia_id = req.user.userId`).

---

## 5. Telas e componentes

| Rota                    | Página                    | Componentes                         |
| ----------------------- | ------------------------- | ----------------------------------- |
| `/pacientes`            | `PaginaListaPacientes`    | `CardPaciente`, `BotaoNovoPaciente` |
| `/pacientes/novo`       | `PaginaCadastrarPaciente` | `FormPaciente`                      |
| `/pacientes/:id`        | `PaginaDetalhePaciente`   | `ResumoPaciente`, `TabsHistorico`   |
| `/pacientes/:id/editar` | `PaginaEditarPaciente`    | `FormPaciente`                      |

`FormPaciente`: react-hook-form + Zod, autocompleta endereço via ViaCEP, calcula IMC ao vivo, sugere tipo de prontuário.

---

## 6. Casos de uso

### Caso 1: Família cadastra paciente

1. `/pacientes` (vazio) → "Cadastrar paciente".
2. Preenche dados obrigatórios.
3. Sistema valida CPF, IMC, sugere tipo de prontuário.
4. Salva, redireciona para detalhe.

### Caso 2: IDOR — Família A tenta acessar paciente da Família B

1. O backend sempre filtra por `familia_id` e retorna `404 PACIENTE_NAO_ENCONTRADO`, sem revelar que o cadastro existe.
2. As políticas RLS repetem a validação no banco.

---

## 7. Testes

- Unit: cálculo de IMC, sugestão de tipo de prontuário e geocodificação.
- Integração: validação das rotas, acesso exclusivo da família e identificadores inválidos.
- Interface: campos clínicos, IMC, sugestão de prontuário, gerenciamento da foto privada e
  histórico de medições com gráficos acessíveis e tabela equivalente.
- Smoke local: cadastrar, listar, editar, enviar/remover foto, criar/listar/excluir medição e
  excluir o paciente com token real e RLS ativo.
- Transferência: ator errado, cancelamento, recusa, expiração idempotente, aceite e troca de
  ownership preservando medições.

---

## 8. Decisões técnicas

| Decisão                            | Por quê                                                      |
| ---------------------------------- | ------------------------------------------------------------ |
| Soft delete (`deletado_em`)        | Histórico de plantão precisa preservar paciente              |
| IMC como coluna gerada             | Sempre consistente, sem cálculo na aplicação                 |
| Lat/lon do paciente                | Usado em validação de check-in (módulo 6)                    |
| Nominatim/OpenStreetMap            | Geocodificação inicial sem dependência de chave comercial    |
| Ownership no backend + RLS         | Defesa em profundidade e proteção contra IDOR                |
| Foto em bucket privado             | Dado pessoal acessível somente por URL assinada temporária   |
| Medições em tabela própria         | Preserva a evolução clínica sem sobrescrever o histórico     |
| SVG + tabela equivalente           | Visualização responsiva com acesso aos valores exatos        |
| Transferência com aceite bilateral | Dados sensíveis não mudam de ownership por ação unilateral   |
| Bloqueio com plantão/foto pendente | Evita corrida operacional e objeto privado na pasta anterior |

---

## 9. Pendências

- [x] Importar paciente de outra família (transferência de cuidado consentida).
- [x] Histórico longitudinal de peso/altura (gráfico).
- [x] Upload de foto opcional do cliente assistido.

---

## 10. Como validar manualmente

1. Logada como família com perfil completo, vá em `/pacientes`.
2. Clique "Cadastrar paciente".
3. Preencha dados: CPF válido, sexo, data nascimento, endereço (auto-completado pelo CEP), motivo "Acompanhamento por idade", responsável "Maria Souza", parentesco "Filha", contato emergência.
4. Adicione peso 70 e altura 1.65 — confira que o IMC aparece (~25,7).
5. Salve. Confirme o paciente na lista.
6. Edite, exclua, e verifique que paciente excluído desaparece da lista mas não dos plantões antigos (quando módulo 5 estiver pronto).
7. No detalhe, adicione uma foto JPEG, PNG ou WebP de até 5 MB; confira a miniatura na lista,
   troque a imagem e depois remova-a.
8. Ainda no detalhe, registre peso e/ou altura em datas diferentes; confira os gráficos e a tabela
   cronológica, tente uma data futura e depois exclua uma das medições.
9. Remova fotos e encerre plantões operacionais; solicite transferência usando o email de outra
   família completa e confira a solicitação na central da lista de pacientes.
10. Na conta de destino, recuse uma solicitação e aceite outra; após o aceite, confirme que o
    cadastro e as medições aparecem somente no destino.

---

### 10.1 Endurecimento e validação em 2026-07-27

- As rotas deixaram de usar `service_role`; todas as operações comuns usam o JWT autenticado e as
  políticas RLS do banco.
- Migration `20260727210000_endurecer_pacientes_rls.sql` adiciona uma RPC mínima de soft delete,
  com verificação de ownership, sem tornar pacientes apagados visíveis.
- `pnpm smoke:local` confirmou criação, listagem, edição, soft delete e invisibilidade posterior,
  além da limpeza automática dos dados sintéticos.
- Migration `20260728050000_fotos_pacientes.sql` cria o bucket privado `fotos-pacientes`, com
  policies de leitura, inserção e remoção limitadas à pasta da família autenticada.
- Upload em duas fases usa ticket assinado e RPC de confirmação que deriva `auth.uid()`, valida
  ownership, caminho, MIME, tamanho e existência do objeto; o backend retorna somente URL assinada
  por uma hora e remove o objeto anterior em trocas.
- Interface acessível permite adicionar, trocar e remover a foto no detalhe, com miniatura também
  na lista de pessoas assistidas.
- Migration `20260728060000_historico_medicoes_paciente.sql` cria a tabela longitudinal com índice,
  unicidade por data, RLS da família e migração dos valores já existentes no cadastro.
- Backend recusa datas futuras, valida ownership antes das operações e usa apenas o JWT da sessão;
  a interface oferece formulário, dois gráficos SVG responsivos e tabela textual equivalente.
- O smoke real comprovou criação, leitura, exclusão, rejeição de data futura e bloqueio de leitura
  por outra conta autenticada.
- Migration `20260728160000_transferencia_cuidado_paciente.sql` implementa solicitação com validade
  de 7 dias, RLS dos participantes e RPCs atômicas de aceite, recusa e cancelamento.
- O aceite revalida ownership, ausência de plantão operacional e de fotos, transfere o paciente e
  seus dados derivados e revoga acessos externos ativos; o worker expira pendências idempotentemente.
- A interface oferece formulário no detalhe e central de recebidas/enviadas na lista de pacientes.
- O smoke com duas famílias comprovou IDOR, cancelamento, recusa, expiração, aceite, troca exclusiva
  de ownership e continuidade das medições.
- Playwright local cobre cadastro em quatro etapas após o onboarding familiar, sugestão automática
  de prontuário, cálculo de IMC, persistência, detalhe e ausência de rolagem horizontal em 412 px.
- Suíte completa com 263 testes (54 shared, 137 backend e 72 frontend), lint, typecheck, builds,
  lint do banco e smoke local aprovados.

---

## 11. Links úteis

- [Regras de negócio §3](../02-regras-de-negocio.md#3-paciente--cliente-assistido)
- [Banco §4.4](../08-banco-de-dados.md#44-pacientes)
- [Segurança §3.3](../07-seguranca.md#33-rls--exemplos)

---

Versão: 1.8 | Última atualização: 2026-07-29
