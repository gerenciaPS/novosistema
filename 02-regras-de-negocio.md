# 02 — Regras de negócio

> Este documento consolida as regras de negócio aprovadas para o MVP. Cada bloco abaixo é referência única — a próxima LLM deve implementar exatamente o que está aqui. Mudanças exigem aprovação explícita da pessoa dona do produto.

---

## 1. Cadastro e autenticação

### Conta de usuário

- Conta nasce **ativa** após confirmação por email (verificação de email é **obrigatória no MVP** — vamos implementar corretamente desde o início, sem o bypass que existia no projeto antigo).
- Senha mínima: **8 caracteres** com pelo menos 1 maiúscula, 1 minúscula, 1 número e 1 caractere especial.
- CPF é **único** no sistema; bloqueia novo cadastro.
- CNPJ pode estar associado a **múltiplos usuários** (futuro: módulo empresa).
- Email é **único** no sistema.
- O usuário somente terá acesso às funcionalidades operacionais após concluir todo o onboarding obrigatório do seu perfil.

### Tentativas e bloqueios

- **3 tentativas falhas** → bloqueio de **5 minutos**.
- Tentativas subsequentes: bloqueio escalonável (10 min, 30 min, 1h).
- Em múltiplas instâncias, contagem, nível e prazo do bloqueio são compartilhados via Redis e
  atualizados atomicamente. Email e IP são pseudonimizados nas chaves com HMAC.

### MFA (autenticação multifator)

- **TOTP (Google Authenticator, Authy, etc.)**, opcional no MVP para todos os usuários, recomendado.
- Admin (perfil futuro): obrigatório.

### Tokens

- **Access token (JWT)**: 1 hora de validade, armazenado em memória no frontend.
- **Refresh token**: 7 dias de validade, armazenado em cookie `HttpOnly, Secure, SameSite=Strict`.
- **Timeout de inatividade**: 60 minutos sem requisição → invalida sessão.

### Recuperação de senha

- Token de recuperação gerado e armazenado exclusivamente pelo Supabase Auth.
- Validade: 1 hora e uso único.
- O formato preferencial é `token_hash`, confirmado pelo backend antes da troca de senha.
- Por compatibilidade com o provedor padrão do Supabase, que pode devolver uma sessão no fragmento
  da URL, o frontend remove o fragmento imediatamente e o backend também aceita o par temporário
  `access_token`/`refresh_token`. Nenhum desses tokens é persistido pela aplicação.
- Em produção, o Supabase Auth envia o email pelo SMTP transacional configurado para o projeto.

---

## 2. Onboarding obrigatório

### Família

Para operar (criar plantões, contratar profissionais), a família precisa:

1. **Perfil da família** preenchido — nome do responsável, CPF, RG, data de nascimento, telefone, endereço completo (CEP, logradouro, número, complemento, bairro, cidade, UF), 2 contatos de emergência, nome do pai, nome da mãe.
2. **Pelo menos 1 paciente** cadastrado.

Documentos não passam por aprovação manual no MVP (auto-aprovação por padrão; auditoria humana em fase futura).

### Profissional

O cadastro começa pela classificação explícita da atuação:

- **Profissional do cuidado / plantão**: cuidador, técnico de enfermagem ou enfermeiro. Pode
  declarar disponibilidade, aparecer na busca de plantões, receber convites e integrar escalas.
- **Profissional assistente / equipe multidisciplinar**: médico, fisioterapeuta, terapeuta
  ocupacional, psicólogo, nutricionista, fonoaudiólogo, gerontólogo ou outro. Acompanha o cliente
  assistido, mas não recebe convites e não participa da escala regular de plantões.

Para ter o perfil liberado na modalidade correspondente, o profissional precisa:

1. **Perfil completo** — nome, CPF, RG, data de nascimento, telefone, email da conta, endereço,
   formação, tempo e descrição da experiência, locais onde trabalhou, casos clínicos/necessidades
   com que possui experiência, cursos, referências com contato, descrição do perfil e modo de
   trabalho.
2. **Foto ao vivo obrigatória** (captura via câmera no momento do cadastro; não permite upload de arquivo da galeria).
3. **Vídeo de apresentação obrigatório** (1 a 3 minutos; o backend valida a presença do vídeo e bloqueia operação se ausente — diferente do projeto antigo que aceitava sem).
4. **Documentos** — RG ou CNH (frente e verso), comprovante de endereço e registro do conselho
   quando aplicável. Comprovantes de formação e certificados podem ser anexados ao perfil.
5. **Registro profissional condicional** — técnico e enfermeiro informam obrigatoriamente número,
   UF, categoria, situação e validade do COREN quando houver. Assistentes informam o conselho
   aplicável (CRM, CREFITO, CRP, CRN, CREFONO ou outro), número e UF; profissões sem conselho podem
   marcar "não se aplica".
6. **Disponibilidade para plantões** — obrigatória somente para cuidador, técnico e enfermeiro:
   dias, faixa horária, raio de atuação e valor por hora ou plantão.

Profissional com perfil **incompleto pode se cadastrar**, mas:

- Não aparece em busca.
- Não pode operar na modalidade correspondente. Profissional do cuidado não aceita plantões e
  assistente não recebe acesso assistencial enquanto houver pendências.
- Recebe lembretes para completar o perfil.

A foto ao vivo também pode ser usada como referência para validações futuras de identidade, como check-in, sem substituir outras formas de autenticação.

---

## 3. Paciente / Cliente assistido

Paciente e cliente assistido são a **mesma entidade**. Cadastrado pela família ou empresa.

### Campos obrigatórios

- Nome completo, CPF, RG, data de nascimento, **sexo**.
- Endereço completo.
- **1 motivo de cuidado** (texto livre — pode ser "Acompanhamento por idade avançada" ou descrição clínica).
- Responsável (nome + grau de parentesco).
- **1 contato de emergência** (nome + telefone).

### Campos opcionais

- Diagnóstico (fallback: "Não especificado" ou "Sem quadro patológico").
- Peso, altura → IMC calculado automaticamente.
- Plano de saúde, médico assistente, alergias, medicamentos em uso.
- **Tipo de prontuário** (Tipo 1, 2 ou 3) definido pela família com sugestão automática baseada nos dados clínicos.

### Transferência de cuidado entre famílias

- A família atual solicita a transferência para o email verificado de outra família completa.
- A família de destino precisa aceitar explicitamente em até **7 dias**; origem pode cancelar e
  destino pode recusar antes disso.
- O sistema bloqueia a transferência enquanto houver plantão operacional ou fotos do paciente ou
  dos materiais. Isso evita trocar ownership durante atendimento e evita manter objetos privados na
  pasta da família anterior.
- No aceite, cadastro, medições e materiais passam atomicamente para a nova família; acessos externos
  ainda ativos são revogados.
- Plantões e prontuários anteriores permanecem acessíveis à família que contratou aquele atendimento,
  como histórico contratual, e não são incorporados ao novo ownership.

---

## 4. Busca de profissionais

### Filtros disponíveis

- Localização e distância máxima (raio em km).
- Disponibilidade (dia/horário do plantão pretendido).
- Faixa de valor por hora ou por plantão.
- Experiência com diagnóstico específico.
- Tipo de profissional (cuidador / técnico / enfermeiro / assistente).
- Nota mínima (avaliação por estrelas).
- Favoritos (apenas profissionais marcados como favorito).
- Tempo na plataforma.
- Selo Presença (bronze, prata, ouro).

### Ordenação

- Padrão: score decrescente (ver fórmula em [Avaliações e Score](#9-avaliacoes-score-e-selo-presenca)).
- Alternativas: distância crescente, valor crescente, mais recente.

### Exibição

- Profissional **indisponível** pode aparecer na busca sinalizado, mas **não é clicável** para contratação direta.
- Cards exibem: foto, nome, tipo, selo, score, distância, valor sugerido, número de plantões realizados.
- Quando não existir profissional disponível, o sistema deve orientar o usuário, sugerir a criação de uma demanda aberta de plantão e disparar notificações conforme os filtros escolhidos.

---

## 5. Plantão (objeto central)

### Ciclo de vida

```
vago
 ├── convite_enviado
 │    ├── interesse_manifestado
 │    │    ├── família seleciona profissional
 │    │    │    ├── convite_oficial
 │    │    │    └── aceito → agendado
 │    │    └── nao_selecionado
 │    ├── em_negociacao → (até 3 rodadas)
 │    │    ├── acordo → agendado
 │    │    └── sem_acordo → vago (volta para busca)
 │    ├── recusado → vago
 │    └── expirado → vago
 └── cancelado (antes de iniciar)

agendado → em_andamento (após check-in válido)
em_andamento → finalizado (após check-out + prontuário finalizado)
```

Manifestação de interesse **não** confirma plantão. Ela apenas informa que o profissional deseja participar. Quando houver múltiplos interessados, a família sempre escolhe o profissional final.

### Regras de criação

- Duração **máxima**: 24 horas.
- Acima de **12 horas**: gera alerta trabalhista (não bloqueia, mas exige aceite da família).
- Profissional define **valor base por hora ou por plantão**.
- Família pode propor valor diferente (entra em fluxo de negociação).

### Reagendamento e recorrência

- Um plantão confirmado só muda de horário após proposta da família e aceite do profissional.
- Reagendamento preserva duração e valor; conflito no aceite mantém o período original.
- Série recorrente nasce de plantão futuro `agendado`, possui de 2 a 12 ocorrências e intervalo de 7,
  14 ou 28 dias.
- As ocorrências só são criadas após o aceite profissional e todas as datas são verificadas na mesma
  transação; qualquer conflito impede a série inteira.
- Cada ocorrência possui ciclo, cancelamento e pagamento próprios.

### Taxa da plataforma

- A política comercial vigente permanece em **15%** sobre o valor bruto para todos os níveis.
- O motor por selo está ativo e escolhe uma configuração versionada para `sem_selo`, `bronze`,
  `prata` ou `ouro` no momento da contratação.
- Plantão e pagamento guardam selo, percentual e configuração aplicados; alterações de vigência não
  recalculam contratos ou cobranças já criados.
- Percentuais diferentes por nível só podem ser publicados após aprovação da política comercial.

### 4 modos de escala

| Modo                                 | Regras                                                                                                                                                                                                                         |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Escala Inteligente (Menor Risco)** | Máx 2 plantões/semana por profissional, máx 12h/plantão, intervalo mín 36h entre plantões, prioriza favoritos. O sistema bloqueia configurações fora desses limites.                                                           |
| **Escala Livre**                     | Família configura sem restrições automáticas, mas o sistema exibe alertas trabalhistas (> 12h, > 2/semana, intervalo < 36h) e **exige aceite explícito** de termo de risco.                                                    |
| **Escala Rápida (Emergencial)**      | Sistema gera automaticamente convites para até 10 profissionais por filtros (localização, avaliação, disponibilidade) ao mesmo tempo. Vários profissionais podem manifestar interesse; a família escolhe quem será contratado. |
| **Escala Customizada**               | Família define critérios próprios (frequência, intervalo, seleção manual de profissionais).                                                                                                                                    |

### Central de Gestão da Assistência

- Cada pessoa assistida possui um calendário operacional próprio.
- O calendário reúne visões mensal, semanal, diária e agenda cronológica.
- Plano de cobertura e plantão são conceitos distintos: um período só é considerado descoberto se
  a família registrou que precisava de assistência naquele horário.
- A família pode planejar horários flexíveis, turnos noturnos, 24 horas, dias úteis, finais de
  semana, dias da semana escolhidos e datas personalizadas.
- Toda ação recorrente ou em lote exige prévia de datas, horas, conflitos, riscos e custo.
- Copiar ou repetir um plantão não copia aceite, pagamento, presença, prontuário ou avaliação e não
  confirma automaticamente o profissional.
- Resumos diário, semanal e mensal usam plantões e pagamentos persistidos e precisam ser
  conciliáveis com o financeiro.
- Plantão que cruza a meia-noite continua sendo uma ocorrência; o resumo diário distribui o custo
  proporcionalmente entre as datas.
- O profissional vê somente sua agenda e seus valores, nunca a grade completa ou os valores de
  outros profissionais da família.
- Uma cobertura 12x36 solo ocupa uma alternância da faixa diurna ou noturna. Duas alternâncias
  complementares da mesma faixa são consolidadas como uma única cobertura 12x36 com dois
  profissionais; a confirmação de um terceiro profissional na faixa é bloqueada no banco.
- Uma pessoa assistida possui no máximo uma configuração de escala ativa em cada período. Qualquer
  sobreposição de vigência é bloqueada no backend e no banco, independentemente do tipo ou turno.
  Uma cobertura 24 horas continua gerando dois espaços por dia dentro dessa única configuração.
- Encerrar uma escala preserva ocorrências históricas e remove apenas espaços futuros sem
  contratação. Se houver profissional confirmado, o encerramento é bloqueado até a conclusão do
  fluxo contratual de cancelamento.
- Cada bloco informa seu valor previsto por ícone. A família escolhe entre valor sempre visível ou
  sob demanda e pode selecionar vários blocos para somar valores e horas.
- O backend retorna `coberturaPendente`; blocos vagos ou ainda sem confirmação usam borda, texto e
  ícone de pendência. Confirmados e familiares não usam a borda. Folgas e desativações nunca a usam.
- A especificação normativa está em
  [`modulos/13-central-gestao-assistencia.md`](./modulos/13-central-gestao-assistencia.md).

### Gestor de Escala

- `gestor_escala` não possui cadastro público. A conta nasce somente por convite administrativo e
  recebe um link seguro para definir a senha.
- O vínculo gestor–família pode ser criado pela própria família ou por administrador. Revogação
  encerra imediatamente o acesso operacional.
- Contato/endereço e preferências/rotina são categorias independentes, desligadas por padrão. A
  autorização é aplicada na API e cada concessão ou revogação fica registrada.
- O gestor trabalha com cuidadores, técnicos de enfermagem e enfermeiros. Profissionais assistentes
  não participam da escala regular.
- O gestor não acessa cobrança, split, repasse, conta bancária nem documentos fiscais do pagador.
  Na gestão mensal, ele acessa somente os valores operacionais necessários para montar a escala:
  valor combinado do plantão, responsável pelo pagamento, destinatário da nota e transporte.
- O pagador é sempre explícito: família/CPF ou empresa/CNPJ. A Presença Saúde permanece pendente e
  inativa até o administrador cadastrar os dados oficiais da empresa.
- O limite operacional é por par `(profissional, pagador)`, de segunda a domingo. Somente plantões
  `agendado`, `em_andamento` ou `finalizado` contam para `X/2`.
- Convite, interesse e negociação aparecem como pendentes e com aviso de que ainda não estão
  confirmados; não entram no limite. O terceiro plantão confirmado do mesmo par exige confirmação
  explícita de risco e recebe destaque visual próprio.
- O gestor lança convite apenas sobre um `espaco_escala` vago já gerado. O banco bloqueia um segundo
  plantão ativo no mesmo espaço, conflito de agenda e acesso a família sem vínculo.
- Mensagens de abertura e reposição são somente geradas para cópia. Reposição lista espaços reais
  ainda abertos; folga, familiar, desativação e qualquer plantão já lançado ficam fora da lista.
- Marcar “não necessário” desativa somente aquele espaço e é reversível pelo gestor. Não altera a
  recorrência nem permite dispensar silenciosamente um horário já contratado ou convidado.
- Resposta de disponibilidade pode ser colada; datas `dd/mm` e expressões como `dia 5` são
  pré-marcadas para revisão humana. Ao salvar, as escolhas viram convites não confirmados.
- Toda criação, edição ou exclusão de plantão é auditada com ator, horário e estados anterior/novo.
  A consulta do gestor é limitada às famílias com vínculo ativo.
- A supervisora de enfermagem usa o mesmo tipo de conta restrita `gestor_escala`, identificado por
  `perfis_gestor_escala.cargo = 'supervisora_enfermagem'`; isso não cria cadastro público nem amplia
  acesso clínico ou financeiro.
- O vínculo pode ser refinado por pessoa assistida. O vínculo gestor–paciente prevalece para a
  gestão mensal e impede que uma casa não autorizada apareça na grade.
- Cada casa possui configuração própria de modalidade, dias, horários, valor e pagador padrão. A
  competência mensal começa como rascunho, gera espaços reais em `espacos_escala` e só depois é
  publicada.
- Atribuições em lote continuam criando convites no ciclo oficial de `plantoes`; não confirmam o
  profissional automaticamente. Alteração após publicação exige motivo e fica auditada.
- O limite absoluto operacional é de quatro plantões confirmados por profissional na mesma semana.
  A partir de dois confirmados para o mesmo pagador, uma nova projeção exige ciência explícita. Um
  conflito real de horário continua bloqueado no banco.

### Negociação

- Apenas a família/empresa **inicia** a negociação (profissional não propõe sozinho).
- Máximo **3 rodadas** (no projeto antigo eram 5; foi reduzido para 3 no MVP).
- Piso mínimo: **70% do valor base** declarado pelo profissional.
- Dupla confirmação obrigatória do profissional ao aceitar (clica "aceitar" → modal de confirmação final).
- Valor aprovado **bloqueia** a base de cobrança para aquele plantão (não há renegociação após aceite).
- Se sem acordo após 3 rodadas: plantão volta para `vago` e aparece na busca aberta.
- Se a família enviar o convite sem alterar o valor base do profissional, não existe negociação; o sistema entende que a família aceitou o valor do profissional.

### Check-in (obrigatório)

- Profissional tira **foto ao vivo** na residência (câmera, não galeria).
- Sistema valida **geolocalização ±100 metros** do endereço cadastrado.
- Check-in permitido na janela configurável de **15 minutos antes até 30 minutos depois** do início do plantão.
- Registra: hora exata, coordenadas GPS, foto, dispositivo.
- Família recebe notificação push + email + (futuro) WhatsApp para até 5 contatos.

Fora da janela autorizada, o sistema não permite check-in imediato. O profissional pode selecionar **Solicitar check-in excepcional**.

Ao solicitar check-in excepcional, o profissional deve:

- Informar obrigatoriamente o motivo do atraso ou da exceção.
- Confirmar geolocalização.
- Capturar foto ao vivo normalmente.

Após o envio:

- A família recebe notificação imediata com motivo, horário da solicitação e ações de aprovar ou recusar.
- Se a família aprovar, o check-in é registrado, o plantão muda para `em_andamento`, o prontuário é liberado e a autorização excepcional é auditada com data, hora, motivo, usuário autorizador e dados técnicos.
- Se a família recusar, o check-in permanece bloqueado, o plantão não inicia e o prontuário continua indisponível.
- Se a família não responder em 15 minutos, o sistema envia um único lembrete.
- A solicitação expira exatamente 30 minutos após o envio. A partir desse instante, o banco bloqueia
  aprovação ou recusa, mesmo que o worker ainda não tenha persistido o estado `expirada`.
- Após a expiração, o profissional deve enviar uma nova solicitação se a exceção ainda for necessária.

### Check-out

- Profissional **não consegue** fazer check-out sem ter preenchido o prontuário do plantão.
- Prontuário obrigatório: descrição do cuidado, intercorrências (quando houver), confirmação de execução das tarefas combinadas.
- Assinatura digital do profissional (PIN ou biometria).
- Check-out também possui janela configurável inicial de **15 minutos antes até 30 minutos depois** do término do plantão.
- Fora da janela autorizada, o profissional deve solicitar check-out excepcional para aprovação da família.

### Cancelamento

- Cancelamento com mais de **24h de antecedência**: estorno total ao cliente.
- Cancelamento com menos de **24h**: política futura configurável (no MVP, registrar cancelamento e marcar como pendente de decisão manual).

---

## 6. Prontuário eletrônico

Três tipos, escolhidos no cadastro do paciente. Cada plantão preenche o prontuário do **tipo correspondente** ao paciente.

Regras gerais:

- O prontuário abre automaticamente após check-in válido.
- O prontuário fecha automaticamente após check-out.
- Não existe prontuário editável sem plantão ativo.
- Após finalização do plantão, o prontuário fica bloqueado para edição comum e só pode receber ajustes por fluxo auditado.
- A família pode configurar, por paciente, orientações, atividades sugeridas e até 20 campos adicionais. Cada check-in captura um snapshot do template vigente, portanto alterações futuras não modificam prontuários já abertos.
- Campos adicionais marcados como obrigatórios bloqueiam a finalização até serem respondidos pelo profissional, assim como os campos clínicos oficiais.

### Tipo 1 — Companhia (autonomia preservada)

Campos: estado geral, nível de consciência, humor, segurança do ambiente, risco de queda, AVDs (alimentação, banho, medicação sob supervisão), atividades realizadas, intercorrências, confirmação técnica.

### Tipo 2 — Auxílio em AVDs (dependência moderada/alta)

Campos: estado geral inicial, mobilidade, higiene, conforto, integridade da pele, alimentação e hidratação, medicações (tabela: dose, horário, via), eliminações, sinais vitais, sono, intercorrências, orientações para o próximo plantão.

### Tipo 3 — Cuidados intensivos (home care)

Campos: estado clínico grave, suporte vital, dispositivos (ventilação, oxigênio, traqueostomia, sonda), procedimentos (aspiração, curativos, medicação EV/IM/SC, controle glicêmico), **sinais vitais OBRIGATÓRIOS** (PA, FC, FR, temperatura, saturação, glicemia), nutrição, eliminações, integridade da pele, intercorrências críticas, conduta clínica, comunicação com médico.

### Variação pediátrica

Para paciente menor de idade (data de nascimento → idade < 18 anos), os campos do prontuário ganham:

- Linguagem adaptada (orientações para responsável, não para o próprio paciente).
- Materiais educativos pediátricos referenciados.
- Alertas pediátricos específicos (febre alta, desidratação, sinais de gravidade).

---

## 7. Alertas trabalhistas (importantíssimo)

O sistema **exibe alerta e exige aceite explícito** da família quando:

- Plantão > **12 horas**.
- Mais de **2 plantões na mesma semana** com o mesmo profissional.
- Intervalo entre plantões consecutivos < **36 horas**.

O aceite é registrado em tabela auditável (`aceites_risco_trabalhista`) com timestamp, IP, usuário, e termo aceito (versionado).

A plataforma **recomenda automaticamente** que a família consulte:

- Antecedentes criminais estaduais.
- CPF / Score (Serasa, Boa Vista, Consumidor Positivo).

A plataforma **não consulta nem armazena** essas informações.

---

## 8. Pagamento e financeiro

### Fluxo

1. **Agendamento do plantão**: cobrança imediata via Asaas (Pix, boleto ou cartão de crédito). Em cartão, o sistema pode usar pré-autorização (modalidade `CREDIT_CARD` com captura posterior).
2. **Profissional faz check-in**: o pagamento é confirmado/capturado.
3. **Plantão finalizado** (check-out + prontuário finalizado): após período de contestação (24h no MVP), ocorre a **transferência para a Wallet** via Asaas:
   - Profissional recebe na Wallet ID dele: 85% do valor bruto.
   - Plataforma retém 15%.
4. Registro de transação com `externalReference` (idempotência), status, ID de cobrança, ID de transferência.

Pagamento somente é liberado após check-in, check-out, prontuário finalizado e término do período de contestação.

### Visualização

**Família:**

- Plantões pagos, pendências, estornos.
- Total gasto no mês.
- Histórico de pagamentos.

**Profissional:**

- Valor bruto por plantão.
- Taxa retida.
- Valor líquido.
- Total semana / mês.
- Transferências recebidas (saldo em Wallet ID do Asaas).

### Responsabilidade fiscal

- Profissionais são responsáveis pela emissão de nota fiscal (MEI / ME / SLU / autônomo).
- Plataforma **não emite nota** pelo serviço prestado pelo profissional; emite apenas pela taxa de intermediação.

---

## 9. Avaliações, Score e Selo Presença

### Avaliação

- **Obrigatória após pagamento confirmado** (não é requisito para encerrar o plantão no MVP).
- Família avalia profissional; profissional avalia família (bidirecional).
- **Uma avaliação por par por plantão**.
- Nota: 0 a 5 com 1 casa decimal.
- Texto opcional (comentário privado e/ou público).
- O profissional avaliado pode publicar uma única resposta ao comentário público feito pela
  família. A resposta é pública, registra data de autoria e não pode ser editada ou substituída.
- Comentário privado nunca é incluído na listagem pública, mesmo quando existe uma resposta.

### Score do profissional (fórmula)

```
Score = 60% × (média das avaliações)
      + 20% × (taxa de conclusão de plantões aceitos)
      + 10% × (tempo médio de resposta a convites — quanto menor, melhor)
      + 10% × (consistência — desvio padrão das avaliações; quanto menor, melhor)
```

### Selo Presença

| Nível      | Score | Avaliações mínimas | Plantões realizados | Conclusão | Cancelamentos máximos |
| ---------- | ----- | ------------------ | ------------------- | --------- | --------------------- |
| **Bronze** | ≥ 4,0 | 10                 | 20                  | ≥ 85%     | 3                     |
| **Prata**  | ≥ 4,5 | 30                 | 50                  | ≥ 90%     | 2                     |
| **Ouro**   | ≥ 4,8 | 50                 | 100                 | ≥ 95%     | 1                     |

Avaliação recebida, finalização ou cancelamento do plantão e resposta a convite afetam
automaticamente o score e o selo. O recálculo ocorre no evento correspondente, e um worker
periódico executa a mesma fórmula como reconciliação de segurança.

---

## 10. Materiais e abastecimento

### Família

Registra itens comprados para o cuidado:

- Fraldas, luvas, gaze, medicamentos, sondas, equipamentos.
- Campos: nome, categoria, quantidade, unidade, data de compra, validade, foto (opcional), observações.
- **Cálculo automático de consumo**: cruza com o que é registrado no prontuário ("usou 2 fraldas") e estima quanto falta.

### Alertas automáticos

- **7 dias antes** de o estoque acabar (com base no consumo médio).
- **Estoque crítico** (< 3 dias).
- **Validade próxima** (< 30 dias).

### Estimativa de gastos

- Total mensal por categoria.
- Comparativo com meses anteriores.

---

## 11. Equipe multidisciplinar (acesso controlado)

A família pode convidar profissionais externos (médico assistente, fisio, fono, TO, psicólogo) para visualizar/contribuir com o prontuário:

- Acesso via **link único + senha temporária** (sem necessidade de cadastro completo).
- Permissões granulares:
  - Leitura apenas.
  - Leitura + inserção de orientações.
  - Leitura + edição (limitado a campos não clínicos).
- **Tempo limitado**: acesso expira em X dias (configurável pela família).
- **Revogável** a qualquer momento pela família.
- **Auditoria completa**: o sistema registra quem acessou, o que viu, o que escreveu, data e hora.

---

## 12. Notificações

| Evento                                  | Família                                                  | Profissional                              |
| --------------------------------------- | -------------------------------------------------------- | ----------------------------------------- |
| Convite de plantão                      | —                                                        | Plataforma + email                        |
| Profissional manifesta interesse        | Plataforma + email                                       | —                                         |
| Família escolhe profissional            | Plataforma + email                                       | Plataforma + email                        |
| Convite oficial aceito                  | Plataforma + email                                       | Plataforma + email                        |
| Início iminente (1h antes)              | Plataforma                                               | Plataforma                                |
| Urgência (< 12h)                        | Plataforma + email + WhatsApp obrigatório                | Plataforma + email + WhatsApp obrigatório |
| Check-in realizado                      | Plataforma + email + WhatsApp para contatos configurados | —                                         |
| Solicitação de check-in excepcional     | Plataforma + email + WhatsApp                            | —                                         |
| Intercorrência registrada no prontuário | Push + email                                             | —                                         |
| Plantão finalizado                      | Plataforma + email                                       | Plataforma                                |
| Pagamento confirmado                    | Email                                                    | Email                                     |
| Avaliação recebida                      | Plataforma                                               | Plataforma                                |
| Material com estoque crítico            | Plataforma + email                                       | —                                         |

Canal preferencial: configurável pelo usuário (default: plataforma + email). Notificações críticas devem ter reforço automático, e convites sem manifestação devem ser reenviados após **5 horas** enquanto ainda fizer sentido operacional.

---

## 13. Quadro-resumo das constantes

| Constante                                          | Valor                                          |
| -------------------------------------------------- | ---------------------------------------------- |
| Duração máxima de plantão                          | 24 h                                           |
| Limite que dispara alerta trabalhista (plantão)    | > 12 h                                         |
| Limite que dispara alerta trabalhista (frequência) | > 2 plantões/semana                            |
| Intervalo mínimo entre plantões                    | 36 h                                           |
| Raio de validação do check-in                      | 100 m                                          |
| Janela de check-in                                 | 15 min antes até 30 min depois                 |
| Janela de check-out                                | 15 min antes até 30 min depois                 |
| Manifestação de interesse                          | Não confirma plantão; exige seleção da família |
| Taxa da plataforma                                 | 15%                                            |
| Piso mínimo de negociação                          | 70% do valor base                              |
| Rodadas máximas de negociação                      | 3                                              |
| Período de contestação após check-out              | 24 h                                           |
| Estorno total se cancelamento > X antes            | 24 h                                           |
| Validade do token de reset de senha                | 1 h                                            |
| Validade do access token                           | 1 h                                            |
| Validade do refresh token                          | 7 dias                                         |
| Timeout de inatividade                             | 60 min                                         |
| Tentativas de login antes do bloqueio              | 3                                              |
| Tempo do primeiro bloqueio                         | 5 min                                          |

---

## 14. Regras fundamentais do marketplace

- Backend e banco são a fonte oficial da verdade.
- Nenhuma tela pode usar dados locais como regra oficial.
- Toda contratação depende de aceite explícito das partes.
- Interesse não significa contratação.
- A família sempre escolhe o profissional quando houver múltiplos interessados.
- Check-in, prontuário e check-out são um único fluxo inseparável.
- Sempre que não houver profissionais disponíveis, o sistema deve orientar o usuário e oferecer alternativas.
- Toda regra crítica deve preservar o posicionamento jurídico de marketplace.

---

## 15. Profissionais internos cadastrados pela empresa

- Administração e supervisora de enfermagem podem cadastrar profissionais entrevistados presencialmente.
- Esses profissionais não precisam de login, foto ou vídeo nesta etapa; a foto continua opcional.
- O cadastro interno não torna o profissional visível na busca pública e não altera o onboarding do marketplace.
- Dados sensíveis da entrevista são acessíveis somente à administração e às supervisoras.
- O profissional poderá receber uma conta futuramente por vínculo explícito, preservando a ficha e o histórico.
- Somente a finalização exige nome, CPF válido, nascimento, celular, parecer e consentimento; rascunhos podem ficar incompletos.
- Um CPF já existente deve abrir/indicar o cadastro correspondente, nunca criar uma segunda identidade.

---

## Fontes deste documento

- `docs/REGRAS_NEGOCIO_MVP_APROVADAS.md`
- `docs/PRD.md`
- `docs/DOCUMENTACAO_ATUAL_SISTEMA_E_REGRAS.md`
- `docs/PERGUNTAS_VALIDACAO_REGRAS_NEGOCIO.md`
- `plataforma-presenca-implementacao-tecnica.md`

---

Versão: 1.9 | Última atualização: 2026-07-30
