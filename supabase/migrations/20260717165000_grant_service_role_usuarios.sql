-- Corrige permissao administrativa usada pelo backend para sincronizar Auth <-> perfil.

grant all on public.usuarios to service_role;
