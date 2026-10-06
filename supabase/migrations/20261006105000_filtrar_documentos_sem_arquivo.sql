-- Documentos cujo arquivo privado deixou de existir nao podem ser revisados.

create or replace function public.listar_documentos_profissionais_revisao()
returns table (
  id uuid,
  usuario_id uuid,
  tipo varchar,
  status varchar,
  motivo_rejeicao text,
  atualizado_em timestamptz,
  storage_path text,
  profissional_nome varchar,
  profissional_email varchar,
  profissional_tipo varchar
)
language plpgsql
security definer
set search_path = public, storage, pg_temp
as $$
begin
  if not exists (
    select 1 from public.usuarios ator
    where ator.id = auth.uid() and ator.tipo = 'admin' and ator.deletado_em is null
  ) then
    raise exception 'acesso negado' using errcode = '42501';
  end if;

  return query
  select d.id, d.usuario_id, d.tipo, d.status, d.motivo_rejeicao,
    d.atualizado_em, d.storage_path, p.nome_completo, u.email, u.tipo
  from public.documentos_profissional d
  join public.perfis_profissional p on p.usuario_id = d.usuario_id
  join public.usuarios u on u.id = d.usuario_id
  join storage.objects arquivo
    on arquivo.bucket_id = 'documentos-profissional'
    and arquivo.name = d.storage_path
  where u.deletado_em is null
  order by
    case d.status when 'em_analise' then 0 when 'rejeitado' then 1 else 2 end,
    d.atualizado_em asc;
end;
$$;

revoke all on function public.listar_documentos_profissionais_revisao() from public, anon;
grant execute on function public.listar_documentos_profissionais_revisao() to authenticated;
