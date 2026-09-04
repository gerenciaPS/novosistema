# ADR 0005 — Storage privado por padrão

> Status: aprovado
> Data: 2026-07-09

## Contexto

O sistema armazena fotos, vídeos, documentos, check-ins e possíveis anexos sensíveis.

## Decisão

Usar Supabase Storage privado com signed URLs. Nenhum bucket sensível deve ser público.

## Consequências

- Acesso a arquivos é temporário e auditável.
- Paths devem ser segmentados por usuário/recurso.
- WhatsApp/email nunca devem enviar documentos sensíveis diretamente.

