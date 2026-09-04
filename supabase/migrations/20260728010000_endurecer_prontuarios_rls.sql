-- Modulo 07: edicao estruturada apenas pelo profissional alocado durante o plantao ativo.

drop policy if exists prontuario_tipo1_profissional_insert on public.prontuarios_tipo1;
create policy prontuario_tipo1_profissional_insert on public.prontuarios_tipo1
for insert to authenticated with check (exists (
  select 1 from public.prontuarios_minimos pr
  join public.plantoes pl on pl.id = pr.plantao_id
  where pr.id = prontuarios_tipo1.prontuario_id
    and pr.profissional_id = auth.uid() and pr.status = 'rascunho'
    and pl.profissional_id = auth.uid() and pl.status = 'em_andamento'
    and pl.deletado_em is null
));
drop policy if exists prontuario_tipo1_profissional_update on public.prontuarios_tipo1;
create policy prontuario_tipo1_profissional_update on public.prontuarios_tipo1
for update to authenticated using (exists (
  select 1 from public.prontuarios_minimos pr
  join public.plantoes pl on pl.id = pr.plantao_id
  where pr.id = prontuarios_tipo1.prontuario_id
    and pr.profissional_id = auth.uid() and pr.status = 'rascunho'
    and pl.profissional_id = auth.uid() and pl.status = 'em_andamento'
    and pl.deletado_em is null
)) with check (exists (
  select 1 from public.prontuarios_minimos pr
  where pr.id = prontuarios_tipo1.prontuario_id and pr.profissional_id = auth.uid()
));

drop policy if exists prontuario_tipo2_profissional_insert on public.prontuarios_tipo2;
create policy prontuario_tipo2_profissional_insert on public.prontuarios_tipo2
for insert to authenticated with check (exists (
  select 1 from public.prontuarios_minimos pr
  join public.plantoes pl on pl.id = pr.plantao_id
  where pr.id = prontuarios_tipo2.prontuario_id
    and pr.profissional_id = auth.uid() and pr.status = 'rascunho'
    and pl.profissional_id = auth.uid() and pl.status = 'em_andamento'
    and pl.deletado_em is null
));
drop policy if exists prontuario_tipo2_profissional_update on public.prontuarios_tipo2;
create policy prontuario_tipo2_profissional_update on public.prontuarios_tipo2
for update to authenticated using (exists (
  select 1 from public.prontuarios_minimos pr
  join public.plantoes pl on pl.id = pr.plantao_id
  where pr.id = prontuarios_tipo2.prontuario_id
    and pr.profissional_id = auth.uid() and pr.status = 'rascunho'
    and pl.profissional_id = auth.uid() and pl.status = 'em_andamento'
    and pl.deletado_em is null
)) with check (exists (
  select 1 from public.prontuarios_minimos pr
  where pr.id = prontuarios_tipo2.prontuario_id and pr.profissional_id = auth.uid()
));

drop policy if exists prontuario_tipo3_profissional_insert on public.prontuarios_tipo3;
create policy prontuario_tipo3_profissional_insert on public.prontuarios_tipo3
for insert to authenticated with check (exists (
  select 1 from public.prontuarios_minimos pr
  join public.plantoes pl on pl.id = pr.plantao_id
  where pr.id = prontuarios_tipo3.prontuario_id
    and pr.profissional_id = auth.uid() and pr.status = 'rascunho'
    and pl.profissional_id = auth.uid() and pl.status = 'em_andamento'
    and pl.deletado_em is null
));
drop policy if exists prontuario_tipo3_profissional_update on public.prontuarios_tipo3;
create policy prontuario_tipo3_profissional_update on public.prontuarios_tipo3
for update to authenticated using (exists (
  select 1 from public.prontuarios_minimos pr
  join public.plantoes pl on pl.id = pr.plantao_id
  where pr.id = prontuarios_tipo3.prontuario_id
    and pr.profissional_id = auth.uid() and pr.status = 'rascunho'
    and pl.profissional_id = auth.uid() and pl.status = 'em_andamento'
    and pl.deletado_em is null
)) with check (exists (
  select 1 from public.prontuarios_minimos pr
  where pr.id = prontuarios_tipo3.prontuario_id and pr.profissional_id = auth.uid()
));

drop policy if exists prontuario_pediatrico_profissional_insert on public.prontuarios_pediatricos;
create policy prontuario_pediatrico_profissional_insert on public.prontuarios_pediatricos
for insert to authenticated with check (exists (
  select 1 from public.prontuarios_minimos pr
  join public.plantoes pl on pl.id = pr.plantao_id
  where pr.id = prontuarios_pediatricos.prontuario_id
    and pr.profissional_id = auth.uid() and pr.status = 'rascunho'
    and pl.profissional_id = auth.uid() and pl.status = 'em_andamento'
    and pl.deletado_em is null
));
drop policy if exists prontuario_pediatrico_profissional_update on public.prontuarios_pediatricos;
create policy prontuario_pediatrico_profissional_update on public.prontuarios_pediatricos
for update to authenticated using (exists (
  select 1 from public.prontuarios_minimos pr
  join public.plantoes pl on pl.id = pr.plantao_id
  where pr.id = prontuarios_pediatricos.prontuario_id
    and pr.profissional_id = auth.uid() and pr.status = 'rascunho'
    and pl.profissional_id = auth.uid() and pl.status = 'em_andamento'
    and pl.deletado_em is null
)) with check (exists (
  select 1 from public.prontuarios_minimos pr
  where pr.id = prontuarios_pediatricos.prontuario_id and pr.profissional_id = auth.uid()
));
