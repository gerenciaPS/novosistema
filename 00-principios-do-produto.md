# 00 — Princípios do produto

> Regras orientadoras para qualquer decisão futura. Leia antes da visão geral quando estiver em dúvida sobre escopo, responsabilidade ou posicionamento jurídico.

---

## 1. O que o sistema nunca deve fazer

- Contratar profissionais em nome da família.
- Escalar automaticamente sem decisão humana final.
- Decidir pela família qual profissional será contratado.
- Substituir decisão humana em contexto clínico, jurídico ou financeiro.
- Criar vínculo empregatício entre plataforma e profissional.
- Exercer supervisão técnica sobre o profissional autônomo.
- Expor dados entre usuários sem ownership ou permissão explícita.
- Permitir acesso a prontuário fora do período e das permissões aprovadas.
- Usar `localStorage`, mock ou cache local como regra oficial.
- Confirmar plantão apenas porque um profissional clicou em "Tenho interesse".

---

## 2. O que o sistema sempre deve fazer

- Registrar histórico das ações críticas.
- Manter rastreabilidade de status, convites, interesses, check-in, check-out, prontuário e pagamento.
- Explicar erros em linguagem clara.
- Orientar o próximo passo quando não houver resultado possível.
- Permitir auditoria de dados sensíveis.
- Respeitar LGPD e minimização de dados.
- Preservar autonomia da família.
- Preservar autonomia técnica do profissional.
- Usar backend e banco como fonte oficial da verdade.
- Validar regra crítica no backend mesmo quando o frontend valida para UX.

---

## 3. Leis máximas do marketplace

1. Backend manda.
2. Interesse não confirma.
3. Família escolhe.
4. Check-in, prontuário e check-out são inseparáveis.
5. Notificações críticas precisam de reforço.
6. Dados sensíveis só aparecem para quem tem permissão.
7. Toda contratação depende de aceite explícito das partes.
8. Toda decisão técnica deve preservar o posicionamento jurídico de marketplace.

---

Versão: 1.0 | Criado em: 2026-07-09
