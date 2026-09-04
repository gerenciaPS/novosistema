-- A exclusao administrativa da serie remove suas ocorrencias sem deixar ciclo de chaves estrangeiras.

alter table public.plantoes drop constraint plantoes_serie_id_fkey;
alter table public.plantoes
  add constraint plantoes_serie_id_fkey
  foreign key (serie_id) references public.series_plantoes(id) on delete cascade;
