-- Impede acesso RPC a funcoes internas e registra o ultimo login pelo trigger do Auth.

revoke all on function public.atualizar_timestamp() from public, anon, authenticated;
revoke all on function public.criar_usuario_apos_signup() from public, anon, authenticated;
revoke all on function public.sincronizar_usuario_apos_auth_update() from public, anon, authenticated;

drop trigger if exists on_auth_user_updated on auth.users;

create or replace function public.sincronizar_usuario_apos_auth_update()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  update public.usuarios
  set
    email = lower(new.email),
    email_verificado = new.email_confirmed_at is not null,
    ultimo_login = new.last_sign_in_at
  where id = new.id;

  return new;
end;
$$;

revoke all on function public.sincronizar_usuario_apos_auth_update() from public, anon, authenticated;

create trigger on_auth_user_updated
after update of email, email_confirmed_at, last_sign_in_at on auth.users
for each row execute function public.sincronizar_usuario_apos_auth_update();

drop function if exists public.registrar_ultimo_login();
