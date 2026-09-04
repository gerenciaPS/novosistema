# 15 — Mapa de permissões

> Matriz inicial de permissões por perfil. Em caso de dúvida, aplicar o menor privilégio e pedir validação da pessoa dona do produto.

---

## 1. Matriz resumida

| Recurso | Família | Cuidador | Técnico | Enfermeiro | Assistente | Empresa | Admin |
|---|---|---|---|---|---|---|---|
| Criar paciente | Sim | Não | Não | Não | Não | Sim | Sim |
| Editar paciente | Sim, próprios | Não | Não | Não | Não | Sim, próprios | Sim |
| Ver paciente | Sim, próprios | Se alocado | Se alocado | Se alocado | Se convidado | Sim, próprios | Sim |
| Criar plantão | Sim | Não | Não | Não | Não | Sim | Sim |
| Manifestar interesse | Não | Sim | Sim | Sim | Não | Não | Sim |
| Escolher profissional | Sim | Não | Não | Não | Não | Sim | Sim |
| Fazer check-in/out | Não | Se alocado | Se alocado | Se alocado | Não | Não | Sim |
| Solicitar check-in excepcional | Não | Se alocado | Se alocado | Se alocado | Não | Não | Sim |
| Aprovar check-in excepcional | Sim | Não | Não | Não | Não | Sim | Sim |
| Editar prontuário | Não | Durante plantão ativo | Durante plantão ativo | Durante plantão ativo | Orientações se autorizado | Conforme permissão | Sim |
| Ver prontuário | Sim | Se alocado | Se alocado | Se alocado | Se autorizado | Conforme permissão | Sim |
| Pagar plantão | Sim | Não | Não | Não | Não | Sim | Sim |
| Ver ganhos | Não | Próprios | Próprios | Próprios | Próprios | Não | Sim |
| Avaliar | Sim | Sim | Sim | Sim | Não por padrão | Sim | Sim |
| Gerenciar materiais | Sim | Registrar consumo se alocado | Registrar consumo se alocado | Registrar consumo se alocado | Não | Sim | Sim |
| Ver auditoria | Não | Não | Não | Não | Não | Limitado | Sim |

---

## 2. Regras gerais

- Família só acessa recursos dos próprios pacientes e plantões.
- Profissional só acessa dados sensíveis quando vinculado ao plantão e dentro da janela autorizada.
- Empresa só acessa pacientes/plantões vinculados à própria organização.
- Admin acessa tudo apenas para suporte, moderação e auditoria, com registro obrigatório.
- Equipe multidisciplinar externa acessa somente por convite, com tempo limitado e permissões explícitas.

---

Versão: 1.0 | Criado em: 2026-07-09
