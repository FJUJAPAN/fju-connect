-- Mapa ao vivo público (página principal): só números agregados por polo.
-- Não expõe nomes de jovens, coordenadores, fichas nem afastados.
create or replace function public.fju_mapa_publico()
returns jsonb language sql stable security definer set search_path to '' as $$
  with c as (
    select lower(polo_slug) slug,
      count(*) semana,
      count(distinct usuario_id) pessoas
    from public.fju_checkin_presencas where registrado_em>=now()-interval '7 days' group by 1)
  select jsonb_build_object(
    'gerado_em', now(),
    'checkins', (select count(*) from public.fju_checkin_presencas where registrado_em>=now()-interval '7 days'),
    'pessoas', (select count(distinct usuario_id) from public.fju_checkin_presencas where registrado_em>=now()-interval '7 days'),
    'polos', coalesce((select jsonb_agg(jsonb_build_object('nome',p.nome,'lat',l.latitude,'lng',l.longitude,
        'semana',coalesce(c.semana,0),'pessoas',coalesce(c.pessoas,0)) order by p.nome)
      from public.fju_polos p
      join public.fju_checkin_locais l on l.slug=lower(p.nome)
      left join c on c.slug=lower(p.nome)
      where p.ativo and l.latitude is not null),'[]'::jsonb));
$$;
revoke all on function public.fju_mapa_publico() from public;
grant execute on function public.fju_mapa_publico() to anon, authenticated;
