# ADR 0002 — Usar Asaas

> Status: aprovado
> Data: 2026-07-09

## Contexto

O produto precisa cobrar famílias no Brasil por Pix, boleto e cartão, além de repassar valores ao profissional.

## Decisão

Usar Asaas como gateway de pagamento, com split via Wallet ID.

## Consequências

- Atende meios de pagamento brasileiros.
- Pagamentos ficam encapsulados em serviço próprio.
- Webhooks precisam ser idempotentes.
- Feature flag `ASAAS_ENABLED` permite desligar a integração real em dev ou incidente.

