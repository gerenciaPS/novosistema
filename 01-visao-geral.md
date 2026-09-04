# 01 — Visão geral do sistema

## O que é "Quero Cuidar"

"Quero Cuidar" (também referenciado como **Plataforma Presença**) é um **marketplace de intermediação tecnológica em saúde domiciliar**. A plataforma conecta famílias e empresas que precisam de cuidado em casa a profissionais autônomos de saúde — cuidadores, técnicos de enfermagem, enfermeiros, e profissionais assistentes (fisioterapeutas, fonoaudiólogos, psicólogos etc.).

A plataforma resolve cinco dores reais:

1. **Mitigação de risco trabalhista** — toda contratação ocorre entre família e profissional autônomo (não há vínculo CLT com a plataforma), com alertas automáticos quando os parâmetros da escala se aproximam de configuração de vínculo (jornada > 12h, mais de 2 plantões/semana, intervalo < 36h).
2. **Continuidade assistencial** — prontuário eletrônico estruturado em 3 tipos (companhia, AVDs, intensivo) garante que toda passagem de plantão seja registrada e compreensível pelo próximo profissional.
3. **Conformidade LGPD** — controle de acesso granular, RLS no banco, registro de auditoria de quem acessou cada dado.
4. **Escalabilidade** — modelo de marketplace digital, sem operação humana de matching, sem central de atendimento como gargalo.
5. **Agilidade na cobertura de plantões** — convites automáticos, manifestação de interesse, notificação em tempo real e seleção final do profissional pela família.

---

## Posicionamento jurídico (crítico)

A plataforma atua **exclusivamente como intermediadora digital**:

- ❌ Não emprega profissionais.
- ❌ Não presta cuidado direto.
- ❌ Não exerce supervisão técnica.
- ❌ Não emite nota fiscal pelo serviço prestado por profissional (responsabilidade fiscal é do profissional via MEI / ME / SLU / autônomo).
- ✅ Atua como marketplace digital, cobrando taxa pelo serviço de intermediação tecnológica (15% padrão; taxa dinâmica por nível de selo no roadmap).

Toda decisão técnica deve preservar esse posicionamento. Em caso de dúvida, perguntar antes de implementar.

A plataforma não interfere na autonomia técnica do profissional nem na decisão da família quanto à contratação.

---

## Perfis de usuário

| Perfil                      | Status MVP | Capacidades principais                                                                                                                                                                                                              |
| --------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Família**                 | ✅ MVP     | Cadastra pacientes, cria escalas, busca profissionais, negocia valores, paga, avalia, gerencia materiais.                                                                                                                           |
| **Cuidador**                | ✅ MVP     | Perfil público, foto, vídeo de apresentação, disponibilidade, recebe convites de plantão, faz check-in/out e prontuário Tipo 1 ou 2.                                                                                                |
| **Técnico de Enfermagem**   | ✅ MVP     | Tudo de cuidador + procedimentos técnicos (medicação EV, curativos), registro COREN, prontuário Tipo 2 ou 3.                                                                                                                        |
| **Enfermeiro**              | ✅ MVP     | Nível superior, emite pareceres técnicos e registra avaliações clínicas quando contratado para isso, visitas domiciliares, parecer clínico, prontuário Tipo 3.                                                                      |
| **Profissional Assistente** | ✅ MVP     | Médico, fisioterapeuta, terapeuta ocupacional, psicólogo, nutricionista, fonoaudiólogo, gerontólogo ou outra especialidade. Acesso limitado ao prontuário (leitura + inserção de orientações). Não participa de plantões regulares. |
| **Empresa**                 | ⚠️ Futuro  | Gestão multi-paciente, múltiplos usuários, relatórios consolidados.                                                                                                                                                                 |
| **Admin**                   | ⚠️ Futuro  | Moderação, suspensão de contas, auditoria, gestão de Selo Presença.                                                                                                                                                                 |

---

## Módulos do sistema

A entrega do MVP está organizada em 13 módulos funcionais (detalhamento em [`modulos/`](./modulos/) e ordem de implementação em [`10-roadmap-modular.md`](./10-roadmap-modular.md)):

1. **Autenticação** — login, registro, recuperação, MFA, sessões.
2. **Cadastros / Perfis** — onboarding de família e dos 4 tipos de profissional.
3. **Pacientes** — cadastro do cliente assistido pela família.
4. **Busca de profissionais** — filtros, ordenação, favoritos.
5. **Plantões** — convite direto ou demanda aberta, manifestação de interesse, seleção pela família, ciclo de vida e negociação.
6. **Notificações** — plataforma, email, WhatsApp, filtros, notificações críticas, lembretes automáticos e urgência.
7. **Check-in / Check-out** — geolocalização ±100 m, foto ao vivo, janela configurável e validação de presença.
8. **Prontuário eletrônico** — disponível somente durante plantão ativo; 3 tipos (companhia, AVDs, intensivo) + pediátrico.
9. **Avaliações, Score e Selo Presença** — feedback bidirecional, scoring, bronze/prata/ouro.
10. **Materiais** — inventário de fraldas, luvas, medicamentos, alertas de validade e reposição.
11. **Pagamentos** — Asaas (Pix/boleto/cartão) + split via Wallet ID do profissional.
12. **Financeiro** — visão família + visão profissional + taxa dinâmica.
13. **Central de Gestão da Assistência** — calendário por pessoa assistida, cobertura, escalas,
    plantões, ações rápidas e resumo financeiro operacional.

O módulo de plantões contempla dois fluxos distintos:

- **Convite direto** a um profissional específico.
- **Demanda aberta** para múltiplos profissionais, com manifestação de interesse e seleção final realizada pela família.

A janela de check-in/check-out deve ser configurável. A regra inicial aprovada é de 15 minutos antes até 30 minutos após o horário do plantão.

---

## Valor para cada perfil

### Para a família

- Encontra profissional disponível na região com avaliações reais.
- Mantém o controle da decisão final sobre qual profissional será contratado.
- Histórico completo do paciente em um único prontuário.
- Pagamento seguro com retenção até a confirmação da entrega do plantão.
- Alertas trabalhistas que protegem a família de configurar vínculo CLT por engano.

### Para o profissional

- Demanda recorrente, sem precisar marketing pessoal.
- Escolhe quais convites deseja aceitar e quais notificações deseja receber.
- Recebe os pagamentos diretamente pela plataforma via Asaas (Wallet ID).
- Constrói reputação verificável (Selo Presença bronze/prata/ouro).
- Sabe exatamente quanto vai receber por plantão (transparência da taxa).

### Para o paciente

- Continuidade do cuidado: cada profissional novo lê o prontuário e sabe o histórico.
- Segurança: check-in com geolocalização garante presença física.
- Equipe multidisciplinar (família + cuidador + enfermeiro + fisio + médico) compartilha informações de forma controlada.

---

## Integrações externas resumidas

| Integração                                      | Função                                                                            |
| ----------------------------------------------- | --------------------------------------------------------------------------------- |
| **Supabase**                                    | PostgreSQL gerenciado + Auth + Storage de fotos/documentos                        |
| **Asaas**                                       | Cobrança em Pix, boleto e cartão; split automático para Wallet ID do profissional |
| **Resend**                                      | Envio de email (verificação, recuperação de senha, notificações)                  |
| **Geolocalização** (Google Maps ou alternativa) | Validação de check-in ±100 m, cálculo de distância                                |
| **WhatsApp Business**                           | Notificações para até 5 contatos externos (roadmap parcial)                       |

Detalhes técnicos em [`12-integracoes-externas.md`](./12-integracoes-externas.md).

---

## Princípios do sistema

- Backend e banco são sempre a fonte oficial da verdade.
- Nenhuma tela pode divergir do status oficial retornado pelo backend.
- Todo plantão depende de manifestação explícita das partes.
- Manifestação de interesse não significa contratação.
- Toda contratação é decisão da família.
- Check-in, check-out e prontuário são inseparáveis.
- Notificações críticas devem possuir mecanismos de reforço.
- O sistema sempre orienta o usuário quando não houver fluxo possível, por exemplo ausência de profissionais disponíveis.
- Toda funcionalidade deve preservar o posicionamento jurídico de marketplace.

---

## O que **NÃO** está no escopo do MVP

Para preservar foco:

- ❌ IA clínica (resumo automático, predição de risco).
- ❌ Handover automático entre profissionais.
- ❌ Módulo Empresa completo (apenas a estrutura de dados está prevista).
- ❌ Validação externa de COREN/CREFITO.
- ❌ MFA obrigatório para todos (apenas opcional; obrigatório só para admin no futuro).
- ❌ Relatórios avançados / BI.
- ❌ Integrações IoT (oxímetro, balança).
- ❌ Banners de patrocinadores e materiais educativos (existe documentação histórica, mas fora do MVP).

Caso a cliente solicite algum desses itens, sinalizar como "fora do escopo aprovado" e pedir confirmação antes de implementar.

---

## Fontes deste documento

- `docs/PRD.md`
- `docs/REGRAS_NEGOCIO_MVP_APROVADAS.md`
- `docs/DOCUMENTACAO_ATUAL_SISTEMA_E_REGRAS.md`
- `plataforma-presenca-fluxograma.md`
- `TIPOS_PROFISSIONAIS_ATUALIZADO.md`

---

Versão: 1.2 | Última atualização: 2026-07-30
