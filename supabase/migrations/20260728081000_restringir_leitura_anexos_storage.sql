-- Anexos ainda nao confirmados ou ja removidos nao podem ser lidos nem pelo uploader.

drop policy if exists anexos_prontuario_participantes_select on storage.objects;
create policy anexos_prontuario_participantes_select
on storage.objects for select to authenticated
using (
  bucket_id = 'documentos-paciente'
  and public.usuario_pode_ler_anexo_prontuario(name)
);

