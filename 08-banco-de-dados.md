# 08 — Banco de dados

> Schema, convenções de migration, padrão de RLS, índices. Todo arquivo SQL deve seguir o template aqui.

---

## 1. Convenções gerais

- **Banco**: PostgreSQL via Supabase.
- **Idioma**: tabelas e colunas em **português, snake_case**.
- **Plural** para nome de tabela (`pacientes`, `plantoes`).
- **Singular** para colunas (`paciente_id`, `nome`).
- **Datas**: `TIMESTAMPTZ` (com timezone). UTC no banco; conversão no app.
- **IDs**: `UUID` (gen_random_uuid()) por padrão.
- **Soft delete**: coluna `deletado_em TIMESTAMPTZ NULL` (não delete físico de dados de usuário).
- **Auditoria**: `criado_em`, `atualizado_em` (trigger automático).
- **RLS**: habilitada em **toda** tabela, sem exceção.

---

## 2. Template obrigatório de migration

Cada migration vai em `apps/backend/src/database/migrations/` com nome `YYYYMMDD_HHMM_descricao.sql`.

**Template** (siga sempre):

```sql
-- ============================================================================
-- Migration: 20260601_1200_criar_tabela_pacientes
-- Descrição: Cria tabela de pacientes com RLS e policies
-- Autor: <nome ou LLM>
-- ============================================================================

-- 1) Tabela
CREATE TABLE pacientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  familia_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nome_completo VARCHAR(200) NOT NULL,
  cpf VARCHAR(11) NOT NULL UNIQUE,
  rg VARCHAR(20),
  data_nascimento DATE NOT NULL,
  sexo VARCHAR(15) NOT NULL CHECK (sexo IN ('masculino', 'feminino', 'nao_informado')),
  -- ... demais colunas
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  deletado_em TIMESTAMPTZ
);

-- 2) Índices
CREATE INDEX idx_pacientes_familia ON pacientes(familia_id) WHERE deletado_em IS NULL;
CREATE INDEX idx_pacientes_cpf ON pacientes(cpf);

-- 3) Trigger de atualizado_em
CREATE TRIGGER trg_pacientes_atualizado_em
  BEFORE UPDATE ON pacientes
  FOR EACH ROW
  EXECUTE FUNCTION atualizar_timestamp();

-- 4) RLS — HABILITAÇÃO OBRIGATÓRIA
ALTER TABLE pacientes ENABLE ROW LEVEL SECURITY;

-- 5) Policies
CREATE POLICY pacientes_familia_all ON pacientes
  FOR ALL
  USING (familia_id = auth.uid() AND deletado_em IS NULL)
  WITH CHECK (familia_id = auth.uid());

CREATE POLICY pacientes_profissional_alocado_select ON pacientes
  FOR SELECT
  USING (
    deletado_em IS NULL AND EXISTS (
      SELECT 1 FROM plantoes
      WHERE plantoes.paciente_id = pacientes.id
        AND plantoes.profissional_id = auth.uid()
        AND plantoes.status IN ('agendado', 'em_andamento', 'finalizado')
    )
  );

-- 6) Comentários (documentação inline)
COMMENT ON TABLE pacientes IS 'Pacientes cadastrados pelas famílias';
COMMENT ON COLUMN pacientes.cpf IS 'CPF apenas dígitos, sem formatação';
```

**Regras invioláveis do template:**

- Bloco 4 (`ENABLE ROW LEVEL SECURITY`) **sempre**.
- Bloco 5 (pelo menos uma policy) **sempre**.
- PR sem RLS é bloqueado pelo CI (linter de SQL).

---

## 3. Função utilitária — trigger de `atualizado_em`

Criar uma vez em `00000000_0000_setup_inicial.sql`:

```sql
CREATE OR REPLACE FUNCTION atualizar_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.atualizado_em = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp;
```

Atenção ao `SET search_path` (lição #3.4).

---

## 4. Schema (entidades principais do MVP)

> Diagrama detalhado abaixo. Cada tabela tem RLS conforme o módulo. Detalhes finais em [`modulos/`](./modulos/).

### 4.1 `usuarios`

```sql
usuarios (
  id UUID PK,                                -- Supabase auth.users.id
  email VARCHAR(200) UNIQUE NOT NULL,
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('familia', 'cuidador', 'tecnico', 'enfermeiro', 'assistente', 'empresa', 'admin')),
  perfil_completo BOOLEAN NOT NULL DEFAULT FALSE,
  email_verificado BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_ativo BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_secret TEXT,
  ultimo_login TIMESTAMPTZ,
  criado_em, atualizado_em, deletado_em
)
```

### 4.2 `perfis_familia`

```sql
perfis_familia (
  id UUID PK,
  usuario_id UUID UNIQUE NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nome_completo, cpf UNIQUE, rg, data_nascimento, telefone,
  cep, logradouro, numero, complemento, bairro, cidade, uf,
  nome_pai, nome_mae,
  contato_emergencia_1_nome, contato_emergencia_1_telefone,
  contato_emergencia_2_nome, contato_emergencia_2_telefone,
  como_ficou_sabendo,
  criado_em, atualizado_em
)
```

### 4.3 `perfis_profissional`

```sql
perfis_profissional (
  id UUID PK,
  usuario_id UUID UNIQUE NOT NULL REFERENCES usuarios(id),
  categoria_atuacao VARCHAR(20) NOT NULL, -- 'plantao' ou 'assistente'
  profissao VARCHAR(40) NOT NULL,
  outra_profissao VARCHAR(100),
  nome_completo, cpf UNIQUE, rg, data_nascimento, telefone,
  endereco (cep, etc.),
  registro_profissional, conselho, uf_conselho,
  categoria_registro, situacao_registro, validade_registro,
  especialidade VARCHAR(100),
  formacao TEXT,
  experiencia_anos INT,
  experiencia_profissional TEXT,
  locais_trabalho TEXT[],
  casos_clinicos TEXT[],
  cursos TEXT[],
  especializacoes TEXT[],
  referencias_profissionais JSONB,
  foto_url TEXT NOT NULL,
  video_apresentacao_url TEXT NOT NULL,
  bio TEXT,
  modo_trabalho TEXT,
  valor_hora NUMERIC(10,2),
  valor_plantao NUMERIC(10,2),
  raio_atuacao_km INT,
  disponibilidade JSONB,           -- apenas profissionais com categoria_atuacao='plantao'
  score NUMERIC(3,2) DEFAULT 0,
  selo_presenca VARCHAR(10) CHECK (selo_presenca IN ('bronze','prata','ouro')),
  total_plantoes INT DEFAULT 0,
  media_notas NUMERIC(3,2) DEFAULT 0,
  total_avaliacoes INT DEFAULT 0,
  taxa_conclusao NUMERIC(5,4) DEFAULT 0,
  tempo_medio_resposta_min INT,
  consistencia NUMERIC(3,2) DEFAULT 0,
  total_cancelamentos INT DEFAULT 0,
  asaas_wallet_id VARCHAR(100),    -- para split
  criado_em, atualizado_em
)
```

### 4.4 `pacientes`

Conforme seção 2 acima. Mais campos: `peso`, `altura`, `imc` (gerado), `diagnostico`, `plano_saude`, `tipo_prontuario`, `medico_assistente`, `alergias`, `medicamentos_uso`, `responsavel_nome`, `responsavel_parentesco`.

### 4.5 `plantoes`

```sql
plantoes (
  id UUID PK,
  familia_id UUID NOT NULL REFERENCES usuarios(id),
  paciente_id UUID NOT NULL REFERENCES pacientes(id),
  profissional_id UUID REFERENCES usuarios(id), -- preenchido após escolha da família ou aceite de convite direto
  tipo_solicitacao VARCHAR(20) CHECK (tipo_solicitacao IN ('convite_direto','demanda_aberta')),
  modo_escala VARCHAR(20) CHECK (modo_escala IN ('inteligente','livre','rapida','customizada')),
  status VARCHAR(30) CHECK (status IN (
    'vago',
    'convite_enviado',
    'interesse_manifestado',
    'em_negociacao',
    'agendado',
    'em_andamento',
    'finalizado',
    'cancelado',
    'recusado',
    'expirado',
    'sem_acordo'
  )),
  inicio TIMESTAMPTZ NOT NULL,
  fim TIMESTAMPTZ NOT NULL,
  duracao_horas NUMERIC(4,2) GENERATED ALWAYS AS (EXTRACT(EPOCH FROM (fim-inicio))/3600) STORED,
  valor_bruto NUMERIC(10,2) NOT NULL,
  taxa_plataforma NUMERIC(10,2) NOT NULL,
  valor_liquido NUMERIC(10,2) NOT NULL,
  alerta_trabalhista BOOLEAN DEFAULT FALSE,
  aceite_risco_id UUID REFERENCES aceites_risco_trabalhista(id),
  asaas_cobranca_id VARCHAR(100),
  asaas_external_reference VARCHAR(100) UNIQUE,
  criado_em, atualizado_em, deletado_em
)
```

### 4.5.1 Planejamento do calendário

O planejamento não reutiliza `plantoes.status` para representar folga ou ausência de necessidade.
As entidades são separadas e relacionadas sem alterar o ciclo contratual existente:

```text
escalas_assistencia
  ├── escala_participantes
  └── espacos_escala
        ├── plantoes.espaco_escala_id
        ├── coberturas_familiares_espaco
        └── observacoes_espaco_escala
```

Para a operação mensal por casa, a camada acima dessas entidades acrescenta:

```text
configuracoes_casa_escala
  └── competencias_escala
        └── espacos_escala.competencia_id
              └── plantoes.espaco_escala_id
                    └── condicoes_operacionais_plantao
```

- `escalas_assistencia`: padrão, vigência, tipo e configuração da necessidade.
  O trigger `escalas_assistencia_validar_periodo` usa trava transacional por pessoa assistida e
  impede duas escalas ativas com intervalos de vigência sobrepostos.
- `espacos_escala`: ocorrência gerada; persiste `vago`, `familiar`, `desativado` ou
  `folga_escala`. Estados profissionais são derivados do plantão associado.
- `escala_participantes`: posições confirmadas do revezamento. Uma escala solo aceita uma posição;
  a escala com dois profissionais aceita duas posições por faixa; cobertura 24h aceita até duas na
  faixa diurna e duas na noturna.
- `preferencias_calendario`: define se o valor numérico aparece sempre ou sob demanda.
- `operacoes_escala`: registra combinação 12x36 e substituição explícita por cobertura 24h.
- `encerrar_escala_assistencia`: encerra a configuração, preserva o histórico e remove somente
  espaços futuros sem profissional confirmado.
- `coberturas_familiares_espaco` e `observacoes_espaco_escala`: mantêm familiar e observação como
  entidades auditáveis, preservando compatibilidade com os campos legados durante a migração.
- `auditoria_espacos_escala`: histórico de familiar, desativação, reativação e observações.
- `pagadores_escala`: identifica família/CPF ou empresa/CNPJ sem alterar a identidade contratual da
  tabela `plantoes`; `pagador_escala_id` também fica na configuração da escala.
- `perfis_gestor_escala`, `vinculos_gestor_familia`, `permissoes_compartilhamento_gestor` e
  `historico_compartilhamento_gestor`: conta convidada, escopo operacional e consentimento
  seletivo auditável.
- `aceites_risco_limite_semanal`: aceite do terceiro ou próximo plantão confirmado por par
  profissional/pagador/semana. Convites pendentes não geram registro nessa tabela.
- `respostas_disponibilidade_escala` e `itens_disponibilidade_escala`: preservam o texto recebido e
  relacionam cada escolha revisada ao espaço e ao convite criado.
- `escala_auditoria`: log imutável de inserção, alteração e exclusão de `plantoes`. A tabela não é
  exposta diretamente; a RPC de consulta remove valores financeiros e aplica o vínculo do gestor.
- `vinculos_gestor_paciente`: recorte de acesso do gestor para uma pessoa assistida específica.
- `configuracoes_casa_escala`: modalidade, dias, horários, valor e pagador padrão da casa.
- `competencias_escala`: mês operacional imutavelmente ligado ao snapshot da configuração e aos
  estados `rascunho`, `publicada` ou `encerrada`.
- `espacos_escala.competencia_id` e `origem`: relacionam cada necessidade à competência e distinguem
  os espaços padrão dos plantões extras, sem duplicar `plantoes`.
- `condicoes_operacionais_plantao`: pagador operacional, destinatário da nota, transporte e
  observações; não armazena cobrança, split, carteira ou repasse.
- `confirmacoes_risco_gestao`: comprova a ciência explícita para projeções acima do limite recomendado.

Restrições GiST impedem sobreposição de espaços e de plantões ativos para o mesmo paciente.
Triggers adicionais impedem cobertura 24h concorrente, terceiro participante em 12x36 e gravações
diretas que contornem as funções transacionais. A substituição 24h compara exatamente os IDs
confirmados na prévia e recusa a operação se surgirem contratos ou escalas novos.

As RPCs operacionais do gestor são `listar_plantoes_semana_gestao`,
`listar_espacos_semana_gestao`, `criar_convite_gestor_espaco`,
`listar_espacos_fechamento_gestao`, `atualizar_necessidade_espaco_gestor`,
`registrar_disponibilidade_gestor`, `confirmar_risco_limite_semanal` e
`listar_auditoria_gestao`. Todas validam o papel e, para gestor, vínculo familiar ativo no banco.

As RPCs da gestão mensal são `listar_casas_gestao_mensal`,
`salvar_configuracao_casa_gestao`, `gerar_competencia_escala_gestao`,
`listar_espacos_gestao_mensal`, `publicar_competencia_escala_gestao`,
`criar_espaco_extra_gestao` e `atribuir_plantoes_gestao_mensal`. Todas reaproveitam
`espacos_escala` e `plantoes`, verificam vínculo por paciente no banco e operam no fuso
`America/Sao_Paulo`.

### 4.6 `convites_plantao`

```sql
convites_plantao (
  id UUID PK,
  plantao_id UUID NOT NULL REFERENCES plantoes(id),
  profissional_id UUID NOT NULL REFERENCES usuarios(id),
  status VARCHAR(20) NOT NULL CHECK (status IN ('enviado','visualizado','aceito','recusado','expirado')),
  enviado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  visualizado_em TIMESTAMPTZ,
  respondido_em TIMESTAMPTZ,
  expira_em TIMESTAMPTZ,
  UNIQUE(plantao_id, profissional_id)
)
```

A notificação avisa; o convite controla estado.

### 4.7 `interesses_plantao`

```sql
interesses_plantao (
  id UUID PK,
  plantao_id UUID NOT NULL REFERENCES plantoes(id),
  profissional_id UUID NOT NULL REFERENCES usuarios(id),
  status VARCHAR(20) NOT NULL CHECK (status IN ('manifestado','selecionado','nao_selecionado','cancelado')),
  mensagem TEXT,
  manifestado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  respondido_em TIMESTAMPTZ,
  UNIQUE(plantao_id, profissional_id)
)
```

Essa tabela impede que "Tenho interesse" seja tratado como aceite final.

### 4.8 `negociacoes_plantao`

```sql
negociacoes_plantao (
  id UUID PK,
  plantao_id UUID NOT NULL REFERENCES plantoes(id),
  rodada INT NOT NULL CHECK (rodada BETWEEN 1 AND 3),
  proponente VARCHAR(15) CHECK (proponente IN ('familia','profissional')),
  valor_proposto NUMERIC(10,2) NOT NULL,
  observacoes TEXT,
  status VARCHAR(20) CHECK (status IN ('proposta','aceita','recusada','contraproposta')),
  criado_em
)
```

### 4.9 `eventos_presenca`

```sql
eventos_presenca (
  id UUID PK,
  plantao_id UUID NOT NULL REFERENCES plantoes(id),
  profissional_id UUID NOT NULL,
  tipo VARCHAR(20) CHECK (tipo IN ('checkin','checkout','checkin_excepcional')),
  foto_url TEXT NOT NULL,
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  distancia_metros NUMERIC(7,2),
  registrado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  aprovado_por_familia_id UUID,
  motivo_excepcional TEXT,
  dispositivo_info JSONB,
  UNIQUE(plantao_id, tipo)
)
```

### 4.10 `solicitacoes_checkin_excepcional`

```sql
solicitacoes_checkin_excepcional (
  id UUID PK,
  plantao_id UUID NOT NULL REFERENCES plantoes(id),
  profissional_id UUID NOT NULL REFERENCES usuarios(id),
  motivo TEXT NOT NULL,
  foto_url TEXT,
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  status VARCHAR(20) CHECK (status IN ('pendente','aprovada','recusada','expirada')),
  solicitado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  respondido_em TIMESTAMPTZ,
  respondido_por UUID REFERENCES usuarios(id)
)
```

### 4.11 `disponibilidades_profissional` e `indisponibilidades_profissional`

```sql
disponibilidades_profissional (
  id UUID PK,
  profissional_id UUID NOT NULL REFERENCES usuarios(id),
  dia_semana INT CHECK (dia_semana BETWEEN 0 AND 6),
  hora_inicio TIME NOT NULL,
  hora_fim TIME NOT NULL,
  ativo BOOLEAN DEFAULT TRUE
)

indisponibilidades_profissional (
  id UUID PK,
  profissional_id UUID NOT NULL REFERENCES usuarios(id),
  data DATE NOT NULL,
  hora_inicio TIME,
  hora_fim TIME,
  motivo TEXT
)
```

Para MVP, `disponibilidade JSONB` em `perfis_profissional` pode acelerar entrega. Quando busca, escala e conflito de agenda forem centrais, preferir a modelagem relacional acima.

### 4.12 `prontuarios`

Tabela base + tabelas filhas por tipo:

- `prontuarios` (id, plantao_id, paciente_id, profissional_id, tipo, status, finalizado_em, assinatura_digital_hash, criado_em).
- `prontuarios_tipo1`, `prontuarios_tipo2`, `prontuarios_tipo3` (cada uma com campos específicos).
- `prontuarios_pediatricos` (variação que pode combinar com tipo 1/2/3).

`status` deve aceitar `rascunho` e `finalizado`. Após finalizado, não pode editar sem fluxo auditado.

### 4.13 `avaliacoes`

```sql
avaliacoes (
  id UUID PK,
  plantao_id UUID NOT NULL REFERENCES plantoes(id),
  avaliador_id UUID NOT NULL REFERENCES usuarios(id),
  avaliado_id UUID NOT NULL REFERENCES usuarios(id),
  tipo VARCHAR(15) CHECK (tipo IN ('familia_para_profissional','profissional_para_familia')),
  nota NUMERIC(2,1) CHECK (nota >= 0 AND nota <= 5),
  comentario_publico TEXT,
  comentario_privado TEXT,
  resposta_profissional TEXT,
  respondida_em TIMESTAMPTZ,
  criado_em,
  UNIQUE(plantao_id, avaliador_id, avaliado_id)
)
```

A tabela não tem leitura direta por usuários. Funções autenticadas separam a listagem pública da
listagem recebida, impedindo que `comentario_privado` seja retornado para terceiros.
`responder_avaliacao_publica` permite somente ao profissional avaliado responder uma vez a um
comentário público da família. A função bloqueia a linha durante a gravação, e a resposta e sua data
são mantidas como um par consistente e imutável.
`recalcular_reputacao_profissional` centraliza a fórmula de score e selo e só pode ser executada
diretamente pelo `service_role`. Triggers internos a chamam após avaliações, mudanças relevantes
dos plantões e respostas a convites; o worker periódico usa a mesma função para reconciliação.

### 4.14 `materiais` e `consumos_material`

```sql
materiais (
  id UUID PK,
  paciente_id UUID NOT NULL REFERENCES pacientes(id),
  nome, categoria, quantidade, unidade,
  data_compra DATE, validade DATE,
  foto_url, observacoes,
  criado_em, atualizado_em
)

consumos_material (
  id UUID PK,
  material_id UUID NOT NULL REFERENCES materiais(id),
  plantao_id UUID REFERENCES plantoes(id),
  quantidade_consumida NUMERIC,
  registrado_em, profissional_id
)

alertas_materiais (
  id UUID PK,
  material_id UUID NOT NULL REFERENCES materiais(id),
  tipo VARCHAR(30),
  disparado_em TIMESTAMPTZ,
  visualizado_em TIMESTAMPTZ
)
```

O saldo é derivado da quantidade comprada menos os consumos imutáveis. A função autenticada
`registrar_consumo_material` bloqueia a linha do material e só registra consumo do profissional
alocado em plantão `em_andamento`. RLS limita o CRUD à família proprietária e a leitura operacional
ao profissional durante o plantão; o worker diário usa `service_role` apenas para manter alertas.

### 4.15 `pagamentos`

```sql
pagamentos (
  id UUID PK,
  plantao_id UUID UNIQUE NOT NULL REFERENCES plantoes(id),
  asaas_cobranca_id VARCHAR(100) NOT NULL,
  asaas_external_reference VARCHAR(100) UNIQUE NOT NULL,
  metodo VARCHAR(10) CHECK (metodo IN ('PIX','BOLETO','CREDIT_CARD')),
  valor_bruto, taxa_plataforma, valor_liquido,
  status VARCHAR(20) CHECK (status IN ('PENDING','RECEIVED','CONFIRMED','OVERDUE','REFUNDED','CHARGEBACK')),
  pago_em TIMESTAMPTZ,
  transferido_em TIMESTAMPTZ,
  confirmacao_checkin_status VARCHAR(25),
  confirmado_checkin_em TIMESTAMPTZ,
  asaas_transfer_id VARCHAR(100),
  criado_em, atualizado_em
)
```

### 4.15.1 `taxas_plataforma`

Estrutura versionada usada pelo motor de taxa por selo. A política comercial vigente mantém 15%
para todos os níveis, mas cada contratação resolve uma linha ativa e registra um snapshot imutável
em `plantoes` e `pagamentos`. Os valores já gravados continuam sendo a fonte histórica oficial.

```sql
taxas_plataforma (
  id UUID PK,
  selo VARCHAR(10) CHECK (selo IN ('sem_selo','bronze','prata','ouro')),
  percentual NUMERIC(5,4) CHECK (percentual BETWEEN 0 AND 1),
  ativa BOOLEAN DEFAULT FALSE,
  vigente_de DATE NOT NULL,
  vigente_ate DATE,
  criado_em TIMESTAMPTZ
)
```

A migration `20260728180000_motor_taxas_por_selo.sql` adiciona `taxa_selo`, `taxa_percentual`,
`taxa_configuracao_id` e `taxa_politica`, além de triggers que recalculam somente antes da
contratação e preservam o snapshot após o agendamento e na criação do pagamento.

### 4.16 `notificacoes`

```sql
notificacoes (
  id UUID PK,
  usuario_id UUID NOT NULL REFERENCES usuarios(id),
  tipo VARCHAR(50) NOT NULL,
  titulo, mensagem,
  payload JSONB,
  lida_em TIMESTAMPTZ,
  criado_em
)
```

O Módulo 12 adiciona preferências por usuário, inscrições e fila Web Push, outbox de WhatsApp,
contatos externos e uma chave idempotente de origem. Triggers transacionais geram os eventos de
pagamento, avaliação, finalização e intercorrência; workers mantêm reforços e processam os canais.

O acesso multidisciplinar usa `acessos_externos_prontuario`,
`orientacoes_externas_prontuario` e `auditoria_acesso_externo`. Apenas hashes SHA-256 do token e
`crypt` da senha temporária são persistidos. RPCs `SECURITY DEFINER` verificam ownership, prazo,
revogação e permissão antes de devolver o recorte permitido do prontuário.

### 4.17 Tokens de autenticação

Tokens de sessão, confirmação e recuperação pertencem exclusivamente ao schema privado do
Supabase Auth. Não criar `tokens_reset_senha` nem `tokens_verificacao_email` no schema `public`.

### 4.18 `aceites_risco_trabalhista`

```sql
aceites_risco_trabalhista (
  id UUID PK,
  usuario_id UUID NOT NULL,
  plantao_id UUID REFERENCES plantoes(id),
  termo_versao VARCHAR(10) NOT NULL,
  motivo VARCHAR(50) NOT NULL,  -- 'duracao_excedida', 'frequencia_excedida', 'intervalo_minimo'
  ip VARCHAR(45),
  user_agent TEXT,
  aceito_em TIMESTAMPTZ NOT NULL DEFAULT now()
)
```

### 4.19 `auditoria_acessos`

Registra acesso a dados sensíveis para compliance LGPD.

### 4.20 `auditoria_eventos`

```sql
auditoria_eventos (
  id UUID PK,
  usuario_id UUID REFERENCES usuarios(id),
  entidade_tipo VARCHAR(50),
  entidade_id UUID,
  acao VARCHAR(50),
  dados_antes JSONB,
  dados_depois JSONB,
  ip VARCHAR(45),
  user_agent TEXT,
  criado_em TIMESTAMPTZ DEFAULT now()
)
```

Usada para plantão, financeiro, prontuário, perfil, aceite de risco e eventos excepcionais.

### 4.22 `favoritos`

```sql
favoritos (
  familia_id UUID NOT NULL,
  profissional_id UUID NOT NULL,
  criado_em TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (familia_id, profissional_id)
)
```

Futuro/MVP se a família precisar de múltiplas listas:

```sql
listas_profissionais (
  id UUID PK,
  familia_id UUID NOT NULL REFERENCES usuarios(id),
  nome TEXT NOT NULL,
  criado_em TIMESTAMPTZ DEFAULT now()
)

listas_profissionais_itens (
  lista_id UUID NOT NULL REFERENCES listas_profissionais(id),
  profissional_id UUID NOT NULL REFERENCES usuarios(id),
  criado_em TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (lista_id, profissional_id)
)
```

### Gestão mensal por casa

As migrations `20261020100000_gestao_escala_mensal.sql`,
`20261020110000_limite_total_gestao_mensal.sql` e
`20261021100000_edicao_auditoria_gestao_mensal.sql` acrescentam, sem substituir `plantoes`:

- `vinculos_gestor_paciente`: autorização por casa, incluindo vínculos específicos de supervisor;
- `configuracoes_casa_escala`: modalidade, dias, horários, valor e pagador padrão;
- `competencias_escala`: fotografia mensal publicável da configuração;
- `condicoes_operacionais_plantao`: pagador, nota, transporte e observações do plantão;
- `confirmacoes_risco_gestao`: ciência explícita das exceções semanais;
- colunas de competência, motivo e campos alterados em `escala_auditoria`.

As operações de atribuir, editar e cancelar são transacionais e autorizadas novamente no banco.
O vínculo do pagador com a família da pessoa assistida é validado por trigger. A auditoria é
acrescentada por funções `SECURITY DEFINER`; os papéis da aplicação não possuem `UPDATE` ou
`DELETE` nessa tabela.

---

## 4.1. Admissão empresarial sem login

O cadastro presencial da empresa é separado do perfil público:

- `profissionais_empresa` guarda a identidade operacional e aceita `usuario_id` nulo;
- `entrevistas_admissao` mantém rascunho, controle de versão, parecer e consentimento;
- `entrevistas_admissao_sensiveis` isola saúde, hábitos, religião e dados familiares;
- `historico_entrevistas` registra toda gravação e finalização;
- `anexos_entrevista` referencia o bucket privado `entrevistas-admissao`.

A função `usuario_pode_gerir_admissoes()` restringe tabelas, RPCs e Storage a `admin` e
`gestor_escala` com cargo `supervisora_enfermagem`. O CPF não pode existir simultaneamente em
`cpfs_usuarios` e `profissionais_empresa`. O futuro vínculo com uma conta deve preencher
`usuario_id`, sem criar um novo registro ou apagar o histórico empresarial.

## 5. Gerenciamento de migrations

### Comandos

```bash
pnpm migrate:create <descricao>   # gera arquivo .sql com timestamp
pnpm migrate:up                   # aplica todas pendentes
pnpm migrate:down                 # reverte a última (se reversível)
pnpm migrate:status               # lista aplicadas e pendentes
pnpm migrate:reset                # apenas em ambiente de teste
```

### Regras

- Migration **nunca** é editada após merge em `main`. Se precisar mudar, **nova migration** que altera.
- Sempre **idempotente** quando possível (`CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`).
- Em produção, sempre rodar em janela de manutenção quando alterar coluna existente.
- Migrations de seed (dados de teste) ficam em `seeds/`, **não** em `migrations/`.

### Verificação de permissões no ambiente hospedado

A migration `20260904140000_restringir_execucao_anonima_funcoes.sql` remove concessões
anônimas indevidas de funções `SECURITY DEFINER`. O ambiente hospedado pode ter grants
diretos para `anon`: revogar somente `PUBLIC` não é suficiente. Os acessos autenticados
efetivos anteriores e os comandos internos de `service_role` são preservados; funções
de trigger deixam de ter execução direta por clientes. Os dois RPCs de compartilhamento
externo que validam token, senha e expiração continuam disponíveis conforme o módulo.

O teste `supabase/tests/execucao_anonima_funcoes.sql` verifica essa fronteira sem alterar
dados. Não se deve revogar indiscriminadamente todos os RPCs autenticados para silenciar
o Advisor: cada aviso exige revisão de autorização e isolamento entre famílias.

O registro da atualização hospedada de 04/09/2026 e as pendências de conexão privada
estão em `docs/novosistema/operacao-testes-netlify.md`.

---

## 6. Geração de tipos TypeScript

```bash
pnpm types:generate
# executa: supabase gen types typescript --local > apps/backend/src/database/types.ts
```

- Arquivo `types.ts` é **commitado** (não em gitignore).
- CI roda esse comando e falha se houver diff.
- Tipos do banco usados nos repositories são importados de `types.ts`; nunca escritos à mão.

---

## 7. Índices

- Toda foreign key recebe índice (Postgres não cria automaticamente).
- Colunas usadas em `WHERE` frequente recebem índice.
- Índice parcial (`WHERE deletado_em IS NULL`) economiza espaço em soft delete.
- Não criar índice "por garantia"; medir antes.

---

## 8. Conexões e pool

- Supabase JS já gerencia conexões.
- Para crons que rodam várias queries em paralelo: usar `pg.Pool` com tamanho configurável (default 10).

---

## 9. Checklist da migration no PR

- [ ] Nome do arquivo segue `YYYYMMDD_HHMM_descricao.sql`?
- [ ] Tabela criada inclui `ENABLE ROW LEVEL SECURITY`?
- [ ] Pelo menos uma policy criada?
- [ ] FKs receberam índice?
- [ ] `criado_em`, `atualizado_em` definidos com default e trigger?
- [ ] Constraints (CHECK, UNIQUE, NOT NULL) explícitas?
- [ ] `pnpm types:generate` rodado e commitado?
- [ ] Doc do módulo em `modulos/` referencia a migration?

---

Versão: 1.4 | Última atualização: 2026-07-27
