-- Atendimento "Fale com a FJU JAPAN"
-- Todo atendimento vai só para a Coordenação Nacional (papel 'nacional' em fju_perfis).
-- Coordenadores de polo e outras patentes não têm acesso nenhum.
-- jovem_id = auth.uid() da conta do jovem; ficha_id aponta para a ficha (fju_jovens) vinculada.

create table if not exists public.atendimentos (
  id uuid primary key default gen_random_uuid(),
  jovem_id uuid not null references auth.users(id) on delete cascade,
  ficha_id uuid references public.fju_jovens(id) on delete set null,
  polo_id uuid references public.fju_polos(id) on delete set null,
  tipo text not null check (tipo in ('duvida','pedido_ajuda','pedido_oracao','sugestao','problema_site')),
  assunto text not null check (char_length(btrim(assunto)) between 1 and 120),
  urgente boolean not null default false,
  status text not null default 'aberto' check (status in ('aberto','em_andamento','resolvido')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  last_message_from text not null default 'jovem' check (last_message_from in ('jovem','nacional')),
  alerta_atraso_enviado boolean not null default false,
  status_alterado_por uuid references auth.users(id) on delete set null
);

create table if not exists public.atendimento_mensagens (
  id uuid primary key default gen_random_uuid(),
  atendimento_id uuid not null references public.atendimentos(id) on delete cascade,
  autor_id uuid default auth.uid() references auth.users(id) on delete set null,
  autor_tipo text not null check (autor_tipo in ('jovem','nacional')),
  texto text not null check (char_length(btrim(texto)) between 1 and 4000),
  interna boolean not null default false,
  created_at timestamptz not null default now(),
  lida_em timestamptz,
  lida_por uuid references auth.users(id) on delete set null,
  constraint atendimento_mensagens_interna_so_nacional check (not (interna and autor_tipo = 'jovem'))
);

create index if not exists atendimentos_status_idx on public.atendimentos(status);
create index if not exists atendimentos_last_message_at_idx on public.atendimentos(last_message_at desc);
create index if not exists atendimentos_jovem_id_idx on public.atendimentos(jovem_id);
create index if not exists atendimentos_polo_id_idx on public.atendimentos(polo_id);
create index if not exists atendimentos_ficha_id_idx on public.atendimentos(ficha_id);
create index if not exists atendimentos_status_alterado_por_idx on public.atendimentos(status_alterado_por);
create index if not exists atendimento_mensagens_atendimento_idx on public.atendimento_mensagens(atendimento_id, created_at);
create index if not exists atendimento_mensagens_nao_lidas_idx on public.atendimento_mensagens(atendimento_id, autor_tipo) where lida_em is null;
create index if not exists atendimento_mensagens_autor_idx on public.atendimento_mensagens(autor_id);
create index if not exists atendimento_mensagens_lida_por_idx on public.atendimento_mensagens(lida_por);

alter table public.atendimentos enable row level security;
alter table public.atendimento_mensagens enable row level security;

-- Sem acesso anônimo. Usuários logados passam pelas políticas abaixo.
revoke all on public.atendimentos from anon, authenticated;
revoke all on public.atendimento_mensagens from anon, authenticated;
grant select, insert, update, delete on public.atendimentos to authenticated;
-- O jovem não vê quem respondeu nem quem leu (autor_id/lida_por): a Nacional lê isso por RPC.
grant select (id, atendimento_id, autor_tipo, texto, interna, created_at, lida_em) on public.atendimento_mensagens to authenticated;
grant insert, delete on public.atendimento_mensagens to authenticated;

-- ── Políticas: atendimentos ──
drop policy if exists atendimentos_select on public.atendimentos;
create policy atendimentos_select on public.atendimentos for select to authenticated
  using (jovem_id = (select auth.uid()) or (select public.fju_eh_nacional()));

drop policy if exists atendimentos_insert on public.atendimentos;
create policy atendimentos_insert on public.atendimentos for insert to authenticated
  with check (jovem_id = (select auth.uid()) or (select public.fju_eh_nacional()));

drop policy if exists atendimentos_update_nacional on public.atendimentos;
create policy atendimentos_update_nacional on public.atendimentos for update to authenticated
  using ((select public.fju_eh_nacional())) with check ((select public.fju_eh_nacional()));

drop policy if exists atendimentos_delete_nacional on public.atendimentos;
create policy atendimentos_delete_nacional on public.atendimentos for delete to authenticated
  using ((select public.fju_eh_nacional()));

-- ── Políticas: mensagens ──
drop policy if exists atendimento_mensagens_select on public.atendimento_mensagens;
create policy atendimento_mensagens_select on public.atendimento_mensagens for select to authenticated
  using (
    (select public.fju_eh_nacional())
    or (
      interna = false
      and exists (select 1 from public.atendimentos a
                  where a.id = atendimento_id and a.jovem_id = (select auth.uid()))
    )
  );

drop policy if exists atendimento_mensagens_insert on public.atendimento_mensagens;
create policy atendimento_mensagens_insert on public.atendimento_mensagens for insert to authenticated
  with check (
    autor_id = (select auth.uid())
    and (
      (autor_tipo = 'nacional' and (select public.fju_eh_nacional()))
      or (
        autor_tipo = 'jovem' and interna = false
        and exists (select 1 from public.atendimentos a
                    where a.id = atendimento_id and a.jovem_id = (select auth.uid()))
      )
    )
  );

drop policy if exists atendimento_mensagens_delete_nacional on public.atendimento_mensagens;
create policy atendimento_mensagens_delete_nacional on public.atendimento_mensagens for delete to authenticated
  using ((select public.fju_eh_nacional()));

-- ── Avisos (e-mail e push) pela Edge Function, com o segredo do agendador ──
create or replace function public.fju_atendimento_chamar_aviso(p_corpo jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://hmacroktklgwkofxsygv.supabase.co/functions/v1/fju-atendimento-aviso',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'FJU_CRON_SECRET')),
    body := p_corpo,
    timeout_milliseconds := 15000);
exception when others then null; -- aviso nunca bloqueia o atendimento
end $$;
revoke all on function public.fju_atendimento_chamar_aviso(jsonb) from public, anon, authenticated;

-- ── Triggers: atendimentos ──
create or replace function public.fju_atendimento_antes_inserir()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_ficha uuid; v_polo uuid;
begin
  select j.id, j.polo_id into v_ficha, v_polo
    from public.fju_vinculos_conta_jovem v
    join public.fju_jovens j on j.id = v.jovem_id and j.excluido_em is null
   where v.usuario_id = new.jovem_id and v.ativo
   order by v.liberado_em desc nulls last limit 1;
  new.ficha_id := v_ficha;
  new.polo_id := v_polo;
  new.assunto := btrim(new.assunto);
  new.status := 'aberto';
  new.created_at := now();
  new.updated_at := now();
  new.last_message_at := now();
  new.last_message_from := 'jovem';
  new.alerta_atraso_enviado := false;
  new.status_alterado_por := null;
  return new;
end $$;

create or replace function public.fju_atendimento_antes_atualizar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.id := old.id;
  new.jovem_id := old.jovem_id;
  new.ficha_id := old.ficha_id;
  new.created_at := old.created_at;
  new.updated_at := now();
  if new.status is distinct from old.status and (select public.fju_eh_nacional()) then
    new.status_alterado_por := auth.uid();
  end if;
  return new;
end $$;

drop trigger if exists atendimentos_antes_inserir on public.atendimentos;
create trigger atendimentos_antes_inserir before insert on public.atendimentos
  for each row execute function public.fju_atendimento_antes_inserir();
drop trigger if exists atendimentos_antes_atualizar on public.atendimentos;
create trigger atendimentos_antes_atualizar before update on public.atendimentos
  for each row execute function public.fju_atendimento_antes_atualizar();

-- ── Triggers: mensagens ──
create or replace function public.fju_atendimento_msg_antes_inserir()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.texto := btrim(new.texto);
  new.created_at := now();
  new.lida_em := null;
  new.lida_por := null;
  if new.autor_tipo = 'jovem' then new.interna := false; end if;
  return new;
end $$;

create or replace function public.fju_atendimento_msg_depois_inserir()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_primeira boolean;
begin
  if new.interna then return new; end if;
  update public.atendimentos a set
    last_message_at = new.created_at,
    last_message_from = new.autor_tipo,
    status = case
      when new.autor_tipo = 'jovem' and a.status = 'resolvido' then 'aberto'
      when new.autor_tipo = 'nacional' and a.status = 'aberto' then 'em_andamento'
      else a.status end
  where a.id = new.atendimento_id;

  if new.autor_tipo = 'nacional' then
    perform public.fju_atendimento_chamar_aviso(jsonb_build_object('evento','resposta','atendimento_id',new.atendimento_id));
  else
    select not exists (select 1 from public.atendimento_mensagens m
                        where m.atendimento_id = new.atendimento_id and m.id <> new.id)
      into v_primeira;
    perform public.fju_atendimento_chamar_aviso(jsonb_build_object(
      'evento', case when v_primeira then 'novo' else 'mensagem' end,
      'atendimento_id', new.atendimento_id));
  end if;
  return new;
end $$;

drop trigger if exists atendimento_mensagens_antes_inserir on public.atendimento_mensagens;
create trigger atendimento_mensagens_antes_inserir before insert on public.atendimento_mensagens
  for each row execute function public.fju_atendimento_msg_antes_inserir();
drop trigger if exists atendimento_mensagens_depois_inserir on public.atendimento_mensagens;
create trigger atendimento_mensagens_depois_inserir after insert on public.atendimento_mensagens
  for each row execute function public.fju_atendimento_msg_depois_inserir();

revoke all on function public.fju_atendimento_antes_inserir() from public, anon, authenticated;
revoke all on function public.fju_atendimento_antes_atualizar() from public, anon, authenticated;
revoke all on function public.fju_atendimento_msg_antes_inserir() from public, anon, authenticated;
revoke all on function public.fju_atendimento_msg_depois_inserir() from public, anon, authenticated;

-- ── RPCs ──
-- Abre um atendimento com a primeira mensagem (roda com as permissões do jovem: RLS vale).
create or replace function public.fju_atendimento_abrir(p_tipo text, p_assunto text, p_texto text, p_urgente boolean default false)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_id uuid; v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Login necessário'; end if;
  if not exists (select 1 from public.fju_vinculos_conta_jovem v where v.usuario_id = v_uid and v.ativo) then
    raise exception 'Ficha vinculada não encontrada';
  end if;
  insert into public.atendimentos(jovem_id, tipo, assunto, urgente)
    values (v_uid, p_tipo, p_assunto, coalesce(p_urgente,false)) returning id into v_id;
  insert into public.atendimento_mensagens(atendimento_id, autor_id, autor_tipo, texto)
    values (v_id, v_uid, 'jovem', p_texto);
  return v_id;
end $$;
revoke all on function public.fju_atendimento_abrir(text,text,text,boolean) from public, anon;
grant execute on function public.fju_atendimento_abrir(text,text,text,boolean) to authenticated;

-- Marca como lidas as mensagens do outro lado. Registra quem leu (lida_por).
create or replace function public.fju_atendimento_marcar_lidas(p_atendimento uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_n integer := 0;
begin
  if v_uid is null then raise exception 'Login necessário'; end if;
  if public.fju_eh_nacional() then
    update public.atendimento_mensagens set lida_em = now(), lida_por = v_uid
     where atendimento_id = p_atendimento and autor_tipo = 'jovem' and lida_em is null;
  elsif exists (select 1 from public.atendimentos a where a.id = p_atendimento and a.jovem_id = v_uid) then
    update public.atendimento_mensagens set lida_em = now(), lida_por = v_uid
     where atendimento_id = p_atendimento and autor_tipo = 'nacional' and interna = false and lida_em is null;
  else
    raise exception 'Atendimento não encontrado';
  end if;
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke all on function public.fju_atendimento_marcar_lidas(uuid) from public, anon;
grant execute on function public.fju_atendimento_marcar_lidas(uuid) to authenticated;

-- Selo: jovem = respostas não lidas; Nacional = atendimentos com mensagem nova não lida.
create or replace function public.fju_atendimentos_nao_lidos()
returns integer language sql stable security invoker set search_path = '' as $$
  select case when (select public.fju_eh_nacional()) then
    (select count(distinct m.atendimento_id)::int from public.atendimento_mensagens m
      where m.autor_tipo = 'jovem' and m.lida_em is null)
  else
    (select count(*)::int from public.atendimento_mensagens m
       join public.atendimentos a on a.id = m.atendimento_id
      where a.jovem_id = (select auth.uid()) and m.autor_tipo = 'nacional'
        and m.interna = false and m.lida_em is null)
  end;
$$;
revoke all on function public.fju_atendimentos_nao_lidos() from public, anon;
grant execute on function public.fju_atendimentos_nao_lidos() to authenticated;

-- Lista do jovem (RLS vale).
create or replace function public.fju_meus_atendimentos()
returns table(id uuid, tipo text, assunto text, urgente boolean, status text, created_at timestamptz,
              last_message_at timestamptz, last_message_from text, nao_lidas integer)
language sql stable security invoker set search_path = '' as $$
  select a.id, a.tipo, a.assunto, a.urgente, a.status, a.created_at, a.last_message_at, a.last_message_from,
         (select count(*)::int from public.atendimento_mensagens m
           where m.atendimento_id = a.id and m.autor_tipo = 'nacional' and m.interna = false and m.lida_em is null)
    from public.atendimentos a
   where a.jovem_id = (select auth.uid())
   order by a.last_message_at desc;
$$;
revoke all on function public.fju_meus_atendimentos() from public, anon;
grant execute on function public.fju_meus_atendimentos() to authenticated;

-- Lista da Nacional, com nome, polo e patente do jovem.
create or replace function public.fju_atendimentos_nacional()
returns table(id uuid, jovem_id uuid, ficha_id uuid, polo_id uuid, polo_nome text, jovem_nome text, patente text,
              tipo text, assunto text, urgente boolean, status text, created_at timestamptz, updated_at timestamptz,
              last_message_at timestamptz, last_message_from text, alerta_atraso_enviado boolean,
              atrasado boolean, nao_lidas integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.fju_eh_nacional() then raise exception 'Acesso restrito à Coordenação Nacional'; end if;
  return query
  select a.id, a.jovem_id, a.ficha_id, a.polo_id, p.nome, j.nome_completo, j.patente,
         a.tipo, a.assunto, a.urgente, a.status, a.created_at, a.updated_at,
         a.last_message_at, a.last_message_from, a.alerta_atraso_enviado,
         (a.status = 'aberto' and a.last_message_from = 'jovem' and a.last_message_at < now() - interval '24 hours'),
         (select count(*)::int from public.atendimento_mensagens m
           where m.atendimento_id = a.id and m.autor_tipo = 'jovem' and m.lida_em is null)
    from public.atendimentos a
    left join public.fju_jovens j on j.id = a.ficha_id
    left join public.fju_polos p on p.id = a.polo_id
   order by a.urgente and a.status <> 'resolvido' desc, a.last_message_at desc;
end $$;
revoke all on function public.fju_atendimentos_nacional() from public, anon;
grant execute on function public.fju_atendimentos_nacional() to authenticated;

-- Conversa vista pela Nacional, com o e-mail de quem respondeu e de quem leu (registro interno).
create or replace function public.fju_atendimento_conversa_nacional(p_atendimento uuid)
returns table(id uuid, autor_tipo text, autor_email text, texto text, interna boolean,
              created_at timestamptz, lida_em timestamptz, lida_por_email text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.fju_eh_nacional() then raise exception 'Acesso restrito à Coordenação Nacional'; end if;
  return query
  select m.id, m.autor_tipo, case when m.autor_tipo = 'nacional' then ua.email::text end, m.texto, m.interna,
         m.created_at, m.lida_em, case when m.autor_tipo = 'jovem' then ul.email::text end
    from public.atendimento_mensagens m
    left join auth.users ua on ua.id = m.autor_id
    left join auth.users ul on ul.id = m.lida_por
   where m.atendimento_id = p_atendimento
   order by m.created_at;
end $$;
revoke all on function public.fju_atendimento_conversa_nacional(uuid) from public, anon;
grant execute on function public.fju_atendimento_conversa_nacional(uuid) to authenticated;

-- ── Alerta de 24h sem resposta (uma única vez por atendimento) ──
create or replace function public.fju_atendimentos_alertar_atrasos()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[];
begin
  with alvo as (
    update public.atendimentos a set alerta_atraso_enviado = true
     where a.status = 'aberto' and a.last_message_from = 'jovem'
       and a.last_message_at < now() - interval '24 hours'
       and not a.alerta_atraso_enviado
    returning a.id)
  select array_agg(id) into v_ids from alvo;
  if v_ids is null then return 0; end if;
  perform public.fju_atendimento_chamar_aviso(jsonb_build_object('evento','atraso','ids',to_jsonb(v_ids)));
  return coalesce(array_length(v_ids,1),0);
end $$;
revoke all on function public.fju_atendimentos_alertar_atrasos() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from cron.job where jobname = 'fju-atendimentos-atraso-24h') then
    perform cron.unschedule('fju-atendimentos-atraso-24h');
  end if;
  perform cron.schedule('fju-atendimentos-atraso-24h', '7 * * * *', 'select public.fju_atendimentos_alertar_atrasos()');
end $$;

-- ── Tempo real: só a tabela de atendimentos (RLS filtra quem recebe) ──
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
                 and schemaname = 'public' and tablename = 'atendimentos') then
    alter publication supabase_realtime add table public.atendimentos;
  end if;
end $$;

-- Selo do site do jovem: só as respostas não lidas dos próprios atendimentos.
create or replace function public.fju_minhas_respostas_nao_lidas()
returns integer language sql stable security invoker set search_path = '' as $$
  select count(*)::int from public.atendimento_mensagens m
    join public.atendimentos a on a.id = m.atendimento_id
   where a.jovem_id = (select auth.uid()) and m.autor_tipo = 'nacional'
     and m.interna = false and m.lida_em is null;
$$;
revoke all on function public.fju_minhas_respostas_nao_lidas() from public, anon;
grant execute on function public.fju_minhas_respostas_nao_lidas() to authenticated;
