# Estado do ambiente de testes — 08/09/2026

## Escopo

- Interface: projeto privado `quero-cuidar-novosistema` no Netlify.
- Banco: projeto Supabase `Quero Cuidar`, ref `ihnllhpajfgwhgocehpa`, São Paulo.
- Backend: permanece no computador local e é publicado por um túnel Cloudflare
  nomeado, sem contratação de hospedagem adicional.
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

## Conexão privada Netlify → backend local

O ambiente remoto usa o caminho relativo `/api/v1`, mantendo a API no mesmo domínio
em que o frontend for aberto (`netlify.app` ou domínio próprio). O Netlify encaminha
essas requisições para `https://api-testes.querocuidar.com.br/api/v1` e adiciona
uma assinatura JWS `HS256`. O backend valida a assinatura, o identificador exato do
projeto Netlify, o contexto `production`, o emissor, o domínio do projeto e a
expiração antes de executar qualquer rota de `/api/v1`.

O segredo da assinatura existe apenas no arquivo local ignorado pelo Git e como
variável protegida do Netlify. Os dois cabeçalhos do proxy que carregam assinaturas
ou tokens transitórios são ocultados nos logs.
Uma chamada direta ao subdomínio do túnel, sem passar pelo Netlify, retorna `403
ACESSO_NEGADO`. O Redis de sessões também permanece local, em container com reinício
automático e porta vinculada apenas a `127.0.0.1:6380`.

O túnel nomeado `quero-cuidar-backend-local` aponta somente
`api-testes.querocuidar.com.br` para `127.0.0.1:3000`; qualquer outro hostname
recebe `404`. Integrações externas (Asaas, e-mail, WhatsApp, mapas, web push e
workers) permanecem desabilitadas neste ambiente de teste.

O script de inicialização do backend usa `tsx src/index.ts`, pois a saída atual do
TypeScript mantém imports ESM sem extensão e não pode ser executada diretamente
por `node dist/index.js`. O build e o typecheck continuam sendo executados na
validação do código.

O backend e o túnel foram instalados como serviços do usuário (`LaunchAgent`) e
reiniciam automaticamente após o login no Mac. Como o macOS impede que serviços
automáticos leiam a pasta Desktop, o backend usa uma cópia operacional privada em
`~/Library/Application Support/QueroCuidar/`; o repositório original continua sendo
a fonte das alterações. O computador precisa permanecer ligado, com sessão iniciada
e Docker Desktop ativo para que frontend remoto, API local e Redis funcionem juntos.

## O que ainda falta

1. Concluir o DNSSEC no Registro.br com o novo registro DS fornecido pela
   Cloudflare e depois confirmar a ativação no painel da Cloudflare.
2. Validar, após o deploy deste commit, o login, a renovação da sessão, o calendário
   e o bloqueio de acesso direto à API.
3. Concluir a revisão dos avisos do Supabase Advisor antes de qualquer abertura ao
   público, com testes de isolamento e autorização por função.

Manter o computador ligado será necessário se o backend continuar local. A privacidade
da interface no Netlify não substitui autenticação, autorização e RLS na API/banco.

## Domínio: mudança de DNS autorizada em 04/09/2026

O usuário autorizou a troca dos servidores DNS de `querocuidar.com.br` para a
Cloudflare, sem contratação de hospedagem ou plano pago. O registro permanece no
Registro.br; validade consultada: 26/04/2029. Os demais domínios da conta não foram
alterados. A Cloudflare confirmou a assinatura **Free ($0)**. A ativação opcional
do Zero Trust não foi concluída porque o fluxo solicitou cartão e autorização para
possíveis cobranças excedentes; nenhum plano pago foi contratado.

Servidores anteriores: `a.auto.dns.br` e `b.auto.dns.br`.
Novos servidores atribuídos: `clark.ns.cloudflare.com` e `joselyn.ns.cloudflare.com`.

Registros anteriores, importados e verificados por consulta direta em **ambos** os
novos servidores antes da confirmação no Registro.br:

| Nome                        | Tipo | Conteúdo                              | TTL anterior / novo |
| --------------------------- | ---- | ------------------------------------- | ------------------- |
| `querocuidar.com.br`        | MX   | prioridade `0`, destino `.` (Null MX) | 900 / 300 s (Auto)  |
| `querocuidar.com.br`        | TXT  | `v=spf1 -all`                         | 900 / 300 s (Auto)  |
| `_dmarc.querocuidar.com.br` | TXT  | `v=DMARC1; p=reject;`                 | 900 / 300 s (Auto)  |

Não havia endereço de site ou servidor de e-mail no formulário simples do Registro.br.
Não foram criados A/AAAA/CNAME para o domínio raiz, `www` ou `api-testes`.

Às aproximadamente 11h00 (America/Sao_Paulo), o Registro.br confirmou **DNS atualizado
com sucesso**, exibindo os dois novos servidores e um período de transição de cerca
de duas horas. Em 08/09/2026, a delegação já respondia por
`clark.ns.cloudflare.com` e `joselyn.ns.cloudflare.com`, e a Cloudflare marcou o
domínio como ativo.

O DS antigo foi removido durante a transição. A Cloudflare gerou um novo DS (key tag
`2371`, algoritmo `13`, digest type `2`), que ainda precisa ser cadastrado no
Registro.br. Não copiar o DS anterior para a nova zona. Até essa confirmação, o DNS
funciona, mas a cadeia DNSSEC permanece incompleta.

Em 08/09/2026, `querocuidar.com.br` foi adicionado ao projeto do Netlify como
domínio principal, com `www.querocuidar.com.br` redirecionando para o principal.
Na Cloudflare, o domínio raiz usa CNAME achatado para
`apex-loadbalancer.netlify.com`, e `www` usa CNAME para
`quero-cuidar-novosistema.netlify.app`; ambos estão em modo **DNS only**. O Netlify
confirmou a configuração DNS. A emissão automática do certificado Let's Encrypt
ainda estava em andamento no encerramento desta atualização.
