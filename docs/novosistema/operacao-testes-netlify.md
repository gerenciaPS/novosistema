# Estado do ambiente de testes — 04/09/2026

## Escopo

- Interface: projeto privado `quero-cuidar-novosistema` no Netlify.
- Banco: projeto Supabase `Quero Cuidar`, ref `ihnllhpajfgwhgocehpa`, São Paulo.
- Backend: permanece local; nenhum túnel ou hospedagem adicional foi ativado.
- Os arquivos `.env` locais não foram substituídos e dados locais não foram importados.

## Backup e ensaio

Backup privado local: `backups/pre-netlify-20260904.fsXemO/`, ignorado pelo Git e
com acesso restrito ao usuário do computador. Contém schema, schema gerenciado,
schema completo, dados (incluindo Auth), histórico de migrations, roles e os sete
arquivos do Storage. Não publicar, anexar a issues nem enviar esse diretório ao Netlify.

A restauração do schema completo, dos dados e do histórico foi testada no banco
isolado `qc_backup_verify_20260904`, no container local `supabase_db_novosistema`.
O banco local de trabalho `postgres` não foi restaurado nem resetado.
Para o ensaio, usou-se `psql --single-transaction -v ON_ERROR_STOP=1`; o carregamento
dos dados utilizou `session_replication_role=replica` apenas na sessão isolada de
restauração, em razão das referências circulares existentes.

Contagens antes e depois: 4 contas em Auth, 1 paciente, 0 plantões, 7 objetos no Storage.
Os sete arquivos foram baixados separadamente: o dump SQL não contém seus bytes.
O backup não é cópia integral da infraestrutura/configuração do Supabase (SMTP,
chaves do projeto, etc.); sua restauração deve ser revisada antes de qualquer uso real.

## Atualização aplicada

As 56 migrations posteriores a `20260721180000` passaram em uma cópia restaurada
antes de serem aplicadas pelo Supabase CLI ao projeto remoto. Em seguida foi aplicada
a migration de restrição de execução anônima, totalizando 74 migrations registradas.
O calendário possui agora `escalas_assistencia`, `espacos_escala` e demais entidades.
Nenhuma tabela de aplicação no schema `public` ficou com RLS desabilitada.

O CLI apresentou um aviso de cache local pg-delta por caminho de certificado ausente.
As migrations retornaram sucesso; o histórico e as tabelas foram conferidos diretamente
por SQL. Não se deve confundir esse aviso de cache com uma migration não aplicada.

## Segurança: pendências abertas

Antes da atualização havia quatro avisos no Advisor. Após as 56 migrations surgiram
grants anônimos inesperados por diferença entre defaults do ambiente local e hospedado.
A migration adicional retirou esses grants e o teste SQL passou local e remotamente.
O teste de regressão local também detectou um grant anônimo indevido inserido dentro
de uma transação que foi revertida.

Resultado restante do Advisor (não é aprovação de segurança):

- 2 avisos de RPC anônimo: compartilhamento externo previsto, com token/senha/expiração;
- 69 avisos de RPC `SECURITY DEFINER` para usuários autenticados: revisar autorização
  e isolamento por função antes de abrir a conexão externa;
- 1 aviso de proteção contra senhas vazadas desabilitada;
- 15 avisos de otimização de chamadas Auth nas policies RLS;
- 2 avisos de policies permissivas múltiplas.

Esses avisos não foram ocultados, suprimidos nem considerados automaticamente resolvidos.
As funções necessárias aos fluxos autenticados não foram removidas para reduzir contagens.

## O que falta para testar pelo Netlify

1. Concluir a revisão dos avisos, com testes de isolamento/autorização.
2. Preparar o backend local com configuração separada para o Supabase hospedado,
   segredos fora do Git e sessões protegidas. Não reutilizar peppers de demonstração.
3. Definir e autorizar o serviço de conexão HTTPS protegida entre Netlify e backend
   local. Não expor diretamente o servidor de desenvolvimento ou o banco local.
4. Configurar o acesso da interface à API pelo mesmo domínio, preservando cookies
   HttpOnly/SameSite e evitando credenciais privadas no bundle do frontend.
5. Validar login, renovação da sessão, calendário e bloqueio de acesso não autorizado.

O backend usa hoje imports sem extensão no build ESM; `node dist/index.js` falhou
com `ERR_MODULE_NOT_FOUND`. O modo local `tsx` e o empacotamento para produção são
fluxos diferentes. A configuração de inicialização ainda precisa ser validada.

Manter o computador ligado será necessário se o backend continuar local. A privacidade
da interface no Netlify não substitui autenticação, autorização e RLS na API/banco.
