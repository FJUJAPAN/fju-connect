-- HELP — textos e mensagens publicados no site. Todos leem o que está publicado; só a Nacional escreve.
create or replace function public.help_eh_nacional()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.fju_perfis p where p.usuario_id = (select auth.uid()) and p.ativo and p.papel = 'nacional');
$$;
revoke all on function public.help_eh_nacional() from public, anon;
grant execute on function public.help_eh_nacional() to authenticated;

create table if not exists public.help_publicacoes (
  id bigint generated always as identity primary key,
  idioma text not null default 'ja' check (idioma in ('ja','pt','en')),
  titulo text not null check (char_length(btrim(titulo)) between 1 and 120),
  texto text not null check (char_length(btrim(texto)) between 1 and 8000),
  publicado boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  publicado_em timestamptz
);

create or replace function public.help_publicacao_datas()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  if new.publicado and new.publicado_em is null then new.publicado_em := now(); end if;
  return new;
end $$;
revoke all on function public.help_publicacao_datas() from public, anon, authenticated;
drop trigger if exists help_publicacao_datas on public.help_publicacoes;
create trigger help_publicacao_datas before insert or update on public.help_publicacoes
  for each row execute function public.help_publicacao_datas();

alter table public.help_publicacoes enable row level security;
revoke all on public.help_publicacoes from public, anon, authenticated;
grant select on public.help_publicacoes to anon, authenticated;
grant insert, update, delete on public.help_publicacoes to authenticated;

drop policy if exists help_publicacoes_ler on public.help_publicacoes;
create policy help_publicacoes_ler on public.help_publicacoes for select to anon, authenticated using (publicado);
drop policy if exists help_publicacoes_nacional on public.help_publicacoes;
create policy help_publicacoes_nacional on public.help_publicacoes for all to authenticated
  using (public.help_eh_nacional()) with check (public.help_eh_nacional());
