# Módulo 16 — Cadastros operacionais da empresa

## Objetivo

Oferecer à administração e à supervisão de enfermagem uma central única para registrar famílias,
clientes assistidos e profissionais atendidos presencialmente. Família e cliente podem existir sem
conta de acesso; o profissional continua no fluxo de entrevista do módulo 15.

## Regras

- A família/responsável deve ser cadastrada antes do cliente assistido.
- Todo cliente assistido possui uma família operacional responsável.
- Login não é obrigatório nesta etapa.
- `familias_empresa.usuario_id` e `clientes_assistidos_empresa.paciente_id` preservam a possibilidade
  de vínculo futuro com as entidades autenticadas, sem apagar o histórico presencial.
- Somente `admin` e `gestor_escala` com cargo `supervisora_enfermagem` podem consultar ou alterar os
  dados; a regra é aplicada no backend e nas políticas RLS.
- Os registros podem ser inativados, sem exclusão física.

## Modelo e API

Migration: `20261104150000_cadastros_operacionais_empresa.sql`.

- `familias_empresa`: responsável, contato, endereço, vínculo e observações.
- `clientes_assistidos_empresa`: pessoa assistida, família responsável, endereço e necessidades de
  cuidado.
- `GET|POST /api/v1/cadastros-empresa/familias`
- `PATCH /api/v1/cadastros-empresa/familias/:id`
- `GET|POST /api/v1/cadastros-empresa/clientes`
- `PATCH /api/v1/cadastros-empresa/clientes/:id`

## Tela

`/empresa/cadastros` reúne três abas: Famílias, Clientes assistidos e Profissionais. A terceira aba
reaproveita integralmente as entrevistas presenciais já existentes.

Status: 🟡 em homologação local.
