-- HELP – FJU JAPAN — Etapa 1: banco e segurança
-- Atendimento por mensagem, público (sem login) e para membros do FJU Connect.
--
-- Quem vê o quê:
--   • Visitante sem login: nenhum acesso direto ao banco. Só pela Edge Function help-publico
--     (service_role), com protocolo + chave secreta (guardada apenas como hash).
--   • Membro logado: só os próprios atendimentos, por RPC. Pode escolher não se identificar.
--   • Equipe HELP (help_equipe): atendente vê os casos novos sem responsável e os atribuídos a ele;
--     supervisor vê tudo. A Coordenação Nacional é supervisora automaticamente.
--   • Coordenadores de polo e demais patentes: nenhum acesso.
--   • Identidade do membro e e-mail de contato ficam em tabelas separadas, sem acesso pela API.
--     A equipe vê nome/polo só quando o membro escolheu se identificar; o e-mail ninguém da equipe vê.
--   • Toda abertura de conversa e toda alteração ficam em help_auditoria.
--   • Casos encerrados são apagados automaticamente 6 meses depois.
-- Nenhuma tabela, função ou política existente é alterada.

-- ═════════════════════════ Tabelas ═════════════════════════

create table if not exists public.help_equipe (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  nome_exibicao text not null check (char_length(btrim(nome_exibicao)) between 1 and 60),
  funcao text not null default 'atendente' check (funcao in ('atendente','supervisor')),
  idiomas text[] not null default array['ja','pt']::text[],
  ativo boolean not null default true,
  criado_por uuid references auth.users(id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.help_atendimentos (
  id uuid primary key default gen_random_uuid(),
  protocolo text not null unique check (protocolo ~ '^HELP-[A-HJ-NP-Z2-9]{6}$'),
  origem text not null check (origem in ('publico','membro')),
  identificado boolean not null default false,
  apelido text check (apelido is null or char_length(apelido) <= 40),
  idioma text not null default 'ja' check (idioma in ('ja','pt')),
  faixa_etaria text check (faixa_etaria is null or faixa_etaria in ('ate_17','18_24','25_30','31_mais')),
  provincia text check (provincia is null or char_length(provincia) <= 20),
  tema text not null default 'outro' check (tema in
    ('relacionamentos','familia','escola_trabalho','vida_no_japao','futuro','fe','conversar','outro')),
  prioridade text not null default 'normal' check (prioridade in ('normal','alta')),
  status text not null default 'novo' check (status in ('novo','em_atendimento','aguardando_pessoa','encerrado')),
  atribuido_a uuid references auth.users(id) on delete set null,
  ultima_msg_em timestamptz not null default now(),
  ultima_msg_autor text not null default 'pessoa' check (ultima_msg_autor in ('pessoa','equipe')),
  alerta_atraso_enviado boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  encerrado_em timestamptz,
  apagar_em timestamptz
);

-- Acesso do visitante e contato: nunca expostos pela API (sem grants).
create table if not exists public.help_acessos (
  atendimento_id uuid primary key references public.help_atendimentos(id) on delete cascade,
  token_hash text not null,
  contato_email text check (contato_email is null or (char_length(contato_email) <= 254 and contato_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'))
);

-- Vínculo com a conta do membro: nunca exposto pela API (sem grants).
create table if not exists public.help_vinculos_membro (
  atendimento_id uuid primary key references public.help_atendimentos(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade
);

create table if not exists public.help_mensagens (
  id uuid primary key default gen_random_uuid(),
  atendimento_id uuid not null references public.help_atendimentos(id) on delete cascade,
  autor_tipo text not null check (autor_tipo in ('pessoa','equipe')),
  autor_id uuid references auth.users(id) on delete set null,
  texto text not null check (char_length(btrim(texto)) between 1 and 4000),
  interna boolean not null default false,
  criado_em timestamptz not null default now(),
  lida_em timestamptz,
  constraint help_mensagens_interna_so_equipe check (not (interna and autor_tipo = 'pessoa'))
);

create table if not exists public.help_auditoria (
  id bigint generated always as identity primary key,
  usuario_id uuid references auth.users(id) on delete set null,
  acao text not null,
  atendimento_id uuid,
  detalhes jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);

-- Limite de envios (anti-abuso) usado pela Edge Function. Guarda só hash, nunca o IP.
create table if not exists public.help_limites (
  chave text not null,
  acao text not null,
  janela timestamptz not null,
  contagem integer not null default 0,
  primary key (chave, acao, janela)
);

create index if not exists help_atendimentos_status_idx on public.help_atendimentos(status, ultima_msg_em desc);
create index if not exists help_atendimentos_atribuido_idx on public.help_atendimentos(atribuido_a);
create index if not exists help_atendimentos_apagar_idx on public.help_atendimentos(apagar_em) where apagar_em is not null;
create index if not exists help_vinculos_usuario_idx on public.help_vinculos_membro(usuario_id);
create index if not exists help_mensagens_atendimento_idx on public.help_mensagens(atendimento_id, criado_em);
create index if not exists help_mensagens_autor_idx on public.help_mensagens(autor_id);
create index if not exists help_mensagens_nao_lidas_idx on public.help_mensagens(atendimento_id, autor_tipo) where lida_em is null;
create index if not exists help_auditoria_atendimento_idx on public.help_auditoria(atendimento_id, criado_em desc);
create index if not exists help_auditoria_usuario_idx on public.help_auditoria(usuario_id);
create index if not exists help_equipe_criado_por_idx on public.help_equipe(criado_por);

alter table public.help_equipe enable row level security;
alter table public.help_atendimentos enable row level security;
alter table public.help_acessos enable row level security;
alter table public.help_vinculos_membro enable row level security;
alter table public.help_mensagens enable row level security;
alter table public.help_auditoria enable row level security;
alter table public.help_limites enable row level security;

revoke all on public.help_equipe, public.help_atendimentos, public.help_acessos, public.help_vinculos_membro,
              public.help_mensagens, public.help_auditoria, public.help_limites from anon, authenticated;

-- ═════════════════════════ Permissões ═════════════════════════

create or replace function public.help_eh_supervisor()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and (
    public.fju_eh_nacional()
    or exists (select 1 from public.help_equipe e
                where e.usuario_id = (select auth.uid()) and e.ativo and e.funcao = 'supervisor'));
$$;

create or replace function public.help_eh_equipe()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and (
    public.help_eh_supervisor()
    or exists (select 1 from public.help_equipe e where e.usuario_id = (select auth.uid()) and e.ativo));
$$;

-- Caso visível para quem está logado na equipe: supervisor vê tudo; atendente vê novos sem responsável e os seus.
create or replace function public.help_pode_ver(p_atendimento uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.help_eh_supervisor()
      or (public.help_eh_equipe() and exists (
            select 1 from public.help_atendimentos a
             where a.id = p_atendimento
               and (a.atribuido_a = (select auth.uid()) or (a.atribuido_a is null and a.status = 'novo'))));
$$;

revoke all on function public.help_eh_supervisor(), public.help_eh_equipe(), public.help_pode_ver(uuid) from public, anon;
grant execute on function public.help_eh_supervisor(), public.help_eh_equipe(), public.help_pode_ver(uuid) to authenticated;

-- Leitura direta só da lista de casos, pela equipe, para o tempo real do painel (sem dados pessoais nesta tabela).
grant select on public.help_atendimentos to authenticated;
drop policy if exists help_atendimentos_select_equipe on public.help_atendimentos;
create policy help_atendimentos_select_equipe on public.help_atendimentos for select to authenticated
  using ((select public.help_eh_supervisor())
         or ((select public.help_eh_equipe())
             and (atribuido_a = (select auth.uid()) or (atribuido_a is null and status = 'novo'))));

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
                 and schemaname = 'public' and tablename = 'help_atendimentos') then
    alter publication supabase_realtime add table public.help_atendimentos;
  end if;
end $$;

-- ═════════════════════════ Utilitários internos ═════════════════════════

create or replace function public.help_novo_protocolo()
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v text; i int; b bytea;
begin
  loop
    b := extensions.gen_random_bytes(6); v := 'HELP-';
    for i in 0..5 loop v := v || substr(v_alfabeto, (get_byte(b, i) % 32) + 1, 1); end loop;
    exit when not exists (select 1 from public.help_atendimentos where protocolo = v);
  end loop;
  return v;
end $$;

create or replace function public.help_hash(p_token text)
returns text language sql immutable security definer set search_path = '' as $$
  select encode(extensions.digest(coalesce(p_token,''), 'sha256'), 'hex');
$$;

create or replace function public.help_registrar(p_acao text, p_atendimento uuid, p_detalhes jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.help_auditoria(usuario_id, acao, atendimento_id, detalhes)
  values ((select auth.uid()), p_acao, p_atendimento, coalesce(p_detalhes,'{}'::jsonb));
$$;

-- Avisos (e-mail / notificação) pela Edge Function help-aviso. Nunca bloqueia o atendimento.
create or replace function public.help_chamar_aviso(p_corpo jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://hmacroktklgwkofxsygv.supabase.co/functions/v1/help-aviso',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'FJU_CRON_SECRET')),
    body := p_corpo,
    timeout_milliseconds := 15000);
exception when others then null;
end $$;

-- Cria o caso e a primeira mensagem (uso interno das RPCs públicas e de membro).
create or replace function public.help_criar(p_origem text, p_usuario uuid, p_identificado boolean,
  p_tema text, p_texto text, p_apelido text, p_idioma text, p_faixa text, p_provincia text, p_email text,
  out atendimento_id uuid, out protocolo text, out token text)
language plpgsql volatile security definer set search_path = '' as $$
begin
  protocolo := public.help_novo_protocolo();
  token := encode(extensions.gen_random_bytes(18), 'hex');
  insert into public.help_atendimentos(protocolo, origem, identificado, apelido, idioma, faixa_etaria, provincia, tema)
  values (protocolo, p_origem, coalesce(p_identificado,false), nullif(btrim(p_apelido),''),
          coalesce(nullif(p_idioma,''),'ja'), nullif(p_faixa,''), nullif(btrim(p_provincia),''),
          coalesce(nullif(p_tema,''),'outro'))
  returning id into atendimento_id;
  insert into public.help_acessos(atendimento_id, token_hash, contato_email)
  values (atendimento_id, public.help_hash(token), nullif(lower(btrim(p_email)),''));
  if p_usuario is not null then
    insert into public.help_vinculos_membro(atendimento_id, usuario_id) values (atendimento_id, p_usuario);
  end if;
  insert into public.help_mensagens(atendimento_id, autor_tipo, texto) values (atendimento_id, 'pessoa', btrim(p_texto));
  perform public.help_chamar_aviso(jsonb_build_object('evento','novo','atendimento_id',atendimento_id));
end $$;

-- Mensagem da pessoa num caso existente (reabre se estava encerrado).
create or replace function public.help_pessoa_enviar(p_atendimento uuid, p_texto text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  insert into public.help_mensagens(atendimento_id, autor_tipo, texto)
  values (p_atendimento, 'pessoa', btrim(p_texto)) returning id into v_id;
  update public.help_atendimentos a set
    ultima_msg_em = now(), ultima_msg_autor = 'pessoa', alerta_atraso_enviado = false, atualizado_em = now(),
    status = case when a.status = 'encerrado' then (case when a.atribuido_a is null then 'novo' else 'em_atendimento' end)
                  when a.status = 'aguardando_pessoa' then 'em_atendimento' else a.status end,
    encerrado_em = null, apagar_em = null
   where a.id = p_atendimento;
  perform public.help_chamar_aviso(jsonb_build_object('evento','mensagem','atendimento_id',p_atendimento));
  return v_id;
end $$;

-- Conversa vista pela pessoa: só mensagens não internas, equipe aparece como "HELP – FJU JAPAN".
create or replace function public.help_pessoa_ver(p_atendimento uuid)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v jsonb;
begin
  update public.help_mensagens set lida_em = now()
   where atendimento_id = p_atendimento and autor_tipo = 'equipe' and not interna and lida_em is null;
  select jsonb_build_object(
    'protocolo', a.protocolo, 'status', a.status, 'idioma', a.idioma, 'tema', a.tema, 'criado_em', a.criado_em,
    'mensagens', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.id, 'autor', case when m.autor_tipo = 'equipe' then 'HELP – FJU JAPAN' else 'voce' end,
        'autor_tipo', m.autor_tipo, 'texto', m.texto, 'criado_em', m.criado_em) order by m.criado_em)
      from public.help_mensagens m where m.atendimento_id = a.id and not m.interna), '[]'::jsonb))
  into v from public.help_atendimentos a where a.id = p_atendimento;
  return v;
end $$;

revoke all on function public.help_novo_protocolo(), public.help_hash(text), public.help_registrar(text,uuid,jsonb),
  public.help_chamar_aviso(jsonb),
  public.help_criar(text,uuid,boolean,text,text,text,text,text,text,text),
  public.help_pessoa_enviar(uuid,text), public.help_pessoa_ver(uuid) from public, anon, authenticated;

-- ═════════════════════════ RPCs do visitante (só service_role / Edge Function) ═════════════════════════

create or replace function public.help_publico_abrir(p_tema text, p_texto text, p_apelido text default null,
  p_idioma text default 'ja', p_faixa text default null, p_provincia text default null, p_email text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r record;
begin
  select * into r from public.help_criar('publico', null, false, p_tema, p_texto, p_apelido, p_idioma, p_faixa, p_provincia, p_email);
  return jsonb_build_object('protocolo', r.protocolo, 'token', r.token);
end $$;

create or replace function public.help_publico_localizar(p_protocolo text, p_token text)
returns uuid language sql stable security definer set search_path = '' as $$
  select a.id from public.help_atendimentos a join public.help_acessos x on x.atendimento_id = a.id
   where a.protocolo = upper(btrim(p_protocolo)) and a.origem = 'publico' and x.token_hash = public.help_hash(btrim(p_token));
$$;

create or replace function public.help_publico_conversa(p_protocolo text, p_token text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid := public.help_publico_localizar(p_protocolo, p_token);
begin
  if v_id is null then raise exception 'HELP_NAO_ENCONTRADO'; end if;
  return public.help_pessoa_ver(v_id);
end $$;

create or replace function public.help_publico_responder(p_protocolo text, p_token text, p_texto text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid := public.help_publico_localizar(p_protocolo, p_token);
begin
  if v_id is null then raise exception 'HELP_NAO_ENCONTRADO'; end if;
  perform public.help_pessoa_enviar(v_id, p_texto);
  return public.help_pessoa_ver(v_id);
end $$;

-- Anti-abuso: conta uma ação por chave (hash do IP) por hora; devolve false se passar do limite.
create or replace function public.help_limite_ok(p_chave text, p_acao text, p_max integer)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare v integer;
begin
  insert into public.help_limites(chave, acao, janela, contagem)
  values (p_chave, p_acao, date_trunc('hour', now()), 1)
  on conflict (chave, acao, janela) do update set contagem = public.help_limites.contagem + 1
  returning contagem into v;
  return v <= p_max;
end $$;

revoke all on function public.help_publico_abrir(text,text,text,text,text,text,text), public.help_publico_localizar(text,text),
  public.help_publico_conversa(text,text), public.help_publico_responder(text,text,text),
  public.help_limite_ok(text,text,integer) from public, anon, authenticated;
grant execute on function public.help_publico_abrir(text,text,text,text,text,text,text), public.help_publico_conversa(text,text),
  public.help_publico_responder(text,text,text), public.help_limite_ok(text,text,integer) to service_role;

-- ═════════════════════════ RPCs do membro logado ═════════════════════════

create or replace function public.help_membro_abrir(p_tema text, p_texto text, p_identificado boolean default true,
  p_apelido text default null, p_idioma text default 'ja')
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r record; v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Login necessário'; end if;
  if (select count(*) from public.help_vinculos_membro v join public.help_atendimentos a on a.id = v.atendimento_id
       where v.usuario_id = v_uid and a.criado_em > now() - interval '1 hour') >= 5 then
    raise exception 'HELP_LIMITE';
  end if;
  select * into r from public.help_criar('membro', v_uid, coalesce(p_identificado,true), p_tema, p_texto, p_apelido,
                                         p_idioma, null, null, null);
  return jsonb_build_object('id', r.atendimento_id, 'protocolo', r.protocolo);
end $$;

create or replace function public.help_membro_dono(p_atendimento uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.help_vinculos_membro v
                  where v.atendimento_id = p_atendimento and v.usuario_id = (select auth.uid()));
$$;

create or replace function public.help_meus_atendimentos()
returns table(id uuid, protocolo text, tema text, status text, identificado boolean, criado_em timestamptz,
              ultima_msg_em timestamptz, ultima_msg_autor text, nao_lidas integer)
language sql stable security definer set search_path = '' as $$
  select a.id, a.protocolo, a.tema, a.status, a.identificado, a.criado_em, a.ultima_msg_em, a.ultima_msg_autor,
         (select count(*)::int from public.help_mensagens m
           where m.atendimento_id = a.id and m.autor_tipo = 'equipe' and not m.interna and m.lida_em is null)
    from public.help_atendimentos a join public.help_vinculos_membro v on v.atendimento_id = a.id
   where v.usuario_id = (select auth.uid())
   order by a.ultima_msg_em desc;
$$;

create or replace function public.help_membro_conversa(p_atendimento uuid)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.help_membro_dono(p_atendimento) then raise exception 'HELP_NAO_ENCONTRADO'; end if;
  return public.help_pessoa_ver(p_atendimento);
end $$;

create or replace function public.help_membro_responder(p_atendimento uuid, p_texto text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.help_membro_dono(p_atendimento) then raise exception 'HELP_NAO_ENCONTRADO'; end if;
  perform public.help_pessoa_enviar(p_atendimento, p_texto);
  return public.help_pessoa_ver(p_atendimento);
end $$;

create or replace function public.help_membro_nao_lidas()
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.help_mensagens m join public.help_vinculos_membro v on v.atendimento_id = m.atendimento_id
   where v.usuario_id = (select auth.uid()) and m.autor_tipo = 'equipe' and not m.interna and m.lida_em is null;
$$;

revoke all on function public.help_membro_abrir(text,text,boolean,text,text), public.help_membro_dono(uuid),
  public.help_meus_atendimentos(), public.help_membro_conversa(uuid), public.help_membro_responder(uuid,text),
  public.help_membro_nao_lidas() from public, anon;
revoke all on function public.help_membro_dono(uuid) from authenticated;
grant execute on function public.help_membro_abrir(text,text,boolean,text,text), public.help_meus_atendimentos(),
  public.help_membro_conversa(uuid), public.help_membro_responder(uuid,text), public.help_membro_nao_lidas() to authenticated;

-- ═════════════════════════ RPCs da equipe HELP ═════════════════════════

-- Para o painel decidir o que mostrar: 'supervisor', 'atendente' ou null.
create or replace function public.help_meu_acesso()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case
    when public.help_eh_supervisor() then jsonb_build_object('funcao','supervisor',
      'nome', coalesce((select e.nome_exibicao from public.help_equipe e where e.usuario_id = (select auth.uid())), 'FJU JAPAN'))
    when public.help_eh_equipe() then jsonb_build_object('funcao','atendente',
      'nome', (select e.nome_exibicao from public.help_equipe e where e.usuario_id = (select auth.uid())))
    else null end;
$$;

create or replace function public.help_equipe_atendimentos(p_status text default null)
returns table(id uuid, protocolo text, origem text, identificado boolean, apelido text, idioma text, faixa_etaria text,
              provincia text, tema text, prioridade text, status text, atribuido_a uuid, atribuido_nome text,
              criado_em timestamptz, ultima_msg_em timestamptz, ultima_msg_autor text, atrasado boolean, nao_lidas integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.help_eh_equipe() then raise exception 'Acesso restrito à equipe HELP'; end if;
  return query
  select a.id, a.protocolo, a.origem, a.identificado, a.apelido, a.idioma, a.faixa_etaria, a.provincia, a.tema,
         a.prioridade, a.status, a.atribuido_a,
         coalesce(e.nome_exibicao, case when a.atribuido_a is not null then 'FJU JAPAN' end),
         a.criado_em, a.ultima_msg_em, a.ultima_msg_autor,
         (a.status <> 'encerrado' and a.ultima_msg_autor = 'pessoa' and a.ultima_msg_em < now() - interval '24 hours'),
         (select count(*)::int from public.help_mensagens m
           where m.atendimento_id = a.id and m.autor_tipo = 'pessoa' and m.lida_em is null)
    from public.help_atendimentos a
    left join public.help_equipe e on e.usuario_id = a.atribuido_a
   where (p_status is null or a.status = p_status)
     and (public.help_eh_supervisor() or a.atribuido_a = auth.uid() or (a.atribuido_a is null and a.status = 'novo'))
   order by (a.status <> 'encerrado' and a.prioridade = 'alta') desc, a.ultima_msg_em desc;
end $$;

-- Detalhe + conversa completa (com notas internas). Registra a abertura na auditoria e marca como lidas.
create or replace function public.help_equipe_conversa(p_atendimento uuid)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v jsonb; v_membro jsonb;
begin
  if not public.help_pode_ver(p_atendimento) then raise exception 'HELP_NAO_ENCONTRADO'; end if;
  perform public.help_registrar('abrir_conversa', p_atendimento);
  update public.help_mensagens set lida_em = now()
   where atendimento_id = p_atendimento and autor_tipo = 'pessoa' and lida_em is null;

  -- Nome e polo só quando o membro escolheu se identificar.
  select jsonb_build_object('nome', j.nome_completo, 'polo', p.nome, 'patente', j.patente)
    into v_membro
    from public.help_atendimentos a
    join public.help_vinculos_membro hv on hv.atendimento_id = a.id
    left join lateral (select vj.jovem_id from public.fju_vinculos_conta_jovem vj
                        where vj.usuario_id = hv.usuario_id and vj.ativo
                        order by vj.liberado_em desc nulls last limit 1) vj on true
    left join public.fju_jovens j on j.id = vj.jovem_id and j.excluido_em is null
    left join public.fju_polos p on p.id = j.polo_id
   where a.id = p_atendimento and a.identificado;

  select jsonb_build_object(
    'id', a.id, 'protocolo', a.protocolo, 'origem', a.origem, 'identificado', a.identificado, 'membro', v_membro,
    'apelido', a.apelido, 'idioma', a.idioma, 'faixa_etaria', a.faixa_etaria, 'provincia', a.provincia, 'tema', a.tema,
    'prioridade', a.prioridade, 'status', a.status, 'atribuido_a', a.atribuido_a, 'criado_em', a.criado_em,
    'tem_email', (x.contato_email is not null),
    'mensagens', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.id, 'autor_tipo', m.autor_tipo,
        'autor_nome', case when m.autor_tipo = 'equipe' then coalesce(e.nome_exibicao,'FJU JAPAN') end,
        'texto', m.texto, 'interna', m.interna, 'criado_em', m.criado_em, 'lida_em', m.lida_em) order by m.criado_em)
      from public.help_mensagens m left join public.help_equipe e on e.usuario_id = m.autor_id
      where m.atendimento_id = a.id), '[]'::jsonb))
  into v
  from public.help_atendimentos a left join public.help_acessos x on x.atendimento_id = a.id
  where a.id = p_atendimento;
  return v;
end $$;

-- Resposta da equipe (ou nota interna). Atendente que responde um caso novo assume o caso.
create or replace function public.help_equipe_responder(p_atendimento uuid, p_texto text, p_interna boolean default false)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid; v_uid uuid := auth.uid();
begin
  if not public.help_pode_ver(p_atendimento) then raise exception 'HELP_NAO_ENCONTRADO'; end if;
  insert into public.help_mensagens(atendimento_id, autor_tipo, autor_id, texto, interna)
  values (p_atendimento, 'equipe', v_uid, btrim(p_texto), coalesce(p_interna,false)) returning id into v_id;
  if not coalesce(p_interna,false) then
    update public.help_atendimentos a set
      ultima_msg_em = now(), ultima_msg_autor = 'equipe', alerta_atraso_enviado = false, atualizado_em = now(),
      atribuido_a = coalesce(a.atribuido_a, v_uid),
      status = case when a.status in ('novo','em_atendimento') then 'aguardando_pessoa' else a.status end
     where a.id = p_atendimento;
    perform public.help_chamar_aviso(jsonb_build_object('evento','resposta','atendimento_id',p_atendimento));
  end if;
  perform public.help_registrar(case when coalesce(p_interna,false) then 'nota_interna' else 'responder' end, p_atendimento);
  return v_id;
end $$;

-- Status, prioridade e responsável. Atendente só pode assumir para si; atribuir a outra pessoa é do supervisor.
create or replace function public.help_equipe_atualizar(p_atendimento uuid, p_status text default null,
  p_prioridade text default null, p_atribuir_a uuid default null, p_liberar boolean default false)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_sup boolean := public.help_eh_supervisor(); a public.help_atendimentos;
begin
  if not public.help_pode_ver(p_atendimento) then raise exception 'HELP_NAO_ENCONTRADO'; end if;
  select * into a from public.help_atendimentos where id = p_atendimento for update;
  if p_atribuir_a is not null and p_atribuir_a <> v_uid then
    if not v_sup then raise exception 'Só o supervisor atribui casos a outra pessoa'; end if;
    if not exists (select 1 from public.help_equipe e where e.usuario_id = p_atribuir_a and e.ativo) then
      raise exception 'Pessoa não está ativa na equipe HELP';
    end if;
  end if;
  if p_liberar and not v_sup and a.atribuido_a is distinct from v_uid then
    raise exception 'Só o supervisor libera casos de outra pessoa';
  end if;
  if p_status is not null and p_status not in ('novo','em_atendimento','aguardando_pessoa','encerrado') then
    raise exception 'Status inválido';
  end if;
  if p_prioridade is not null and p_prioridade not in ('normal','alta') then raise exception 'Prioridade inválida'; end if;

  update public.help_atendimentos set
    status = coalesce(p_status, status),
    prioridade = coalesce(p_prioridade, prioridade),
    atribuido_a = case when p_liberar then null when p_atribuir_a is not null then p_atribuir_a else atribuido_a end,
    encerrado_em = case when coalesce(p_status, status) = 'encerrado' then coalesce(encerrado_em, now()) else null end,
    apagar_em = case when coalesce(p_status, status) = 'encerrado' then coalesce(apagar_em, now() + interval '6 months') else null end,
    atualizado_em = now()
   where id = p_atendimento;

  perform public.help_registrar('atualizar', p_atendimento, jsonb_strip_nulls(jsonb_build_object(
    'status', p_status, 'prioridade', p_prioridade, 'atribuido_a', p_atribuir_a, 'liberar', nullif(p_liberar,false))));
end $$;

create or replace function public.help_equipe_nao_lidos()
returns integer language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.help_eh_equipe() then return 0; end if;
  return (select count(distinct m.atendimento_id)::int
            from public.help_mensagens m join public.help_atendimentos a on a.id = m.atendimento_id
           where m.autor_tipo = 'pessoa' and m.lida_em is null
             and (public.help_eh_supervisor() or a.atribuido_a = auth.uid() or (a.atribuido_a is null and a.status = 'novo')));
end $$;

-- Gestão da equipe (supervisor).
create or replace function public.help_equipe_membros()
returns table(usuario_id uuid, email text, nome_exibicao text, funcao text, idiomas text[], ativo boolean, criado_em timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.help_eh_supervisor() then raise exception 'Acesso restrito ao supervisor HELP'; end if;
  return query select e.usuario_id, u.email::text, e.nome_exibicao, e.funcao, e.idiomas, e.ativo, e.criado_em
    from public.help_equipe e left join auth.users u on u.id = e.usuario_id order by e.ativo desc, e.nome_exibicao;
end $$;

create or replace function public.help_equipe_salvar_membro(p_email text, p_nome text, p_funcao text default 'atendente',
  p_ativo boolean default true, p_idiomas text[] default array['ja','pt']::text[])
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_usuario uuid;
begin
  if not public.help_eh_supervisor() then raise exception 'Acesso restrito ao supervisor HELP'; end if;
  select u.id into v_usuario from auth.users u where lower(u.email) = lower(btrim(p_email)) limit 1;
  if v_usuario is null then raise exception 'Nenhuma conta do FJU Connect com este e-mail'; end if;
  if p_funcao not in ('atendente','supervisor') then raise exception 'Função inválida'; end if;
  insert into public.help_equipe(usuario_id, nome_exibicao, funcao, idiomas, ativo, criado_por)
  values (v_usuario, btrim(p_nome), p_funcao, coalesce(p_idiomas, array['ja','pt']), coalesce(p_ativo,true), auth.uid())
  on conflict (usuario_id) do update set nome_exibicao = excluded.nome_exibicao, funcao = excluded.funcao,
    idiomas = excluded.idiomas, ativo = excluded.ativo, atualizado_em = now();
  if not coalesce(p_ativo,true) then
    update public.help_atendimentos set atribuido_a = null, atualizado_em = now()
     where atribuido_a = v_usuario and status <> 'encerrado';
  end if;
  perform public.help_registrar('equipe_salvar', null, jsonb_build_object('usuario_id', v_usuario, 'funcao', p_funcao, 'ativo', p_ativo));
  return v_usuario;
end $$;

create or replace function public.help_auditoria_caso(p_atendimento uuid)
returns table(criado_em timestamptz, acao text, quem text, detalhes jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.help_eh_supervisor() then raise exception 'Acesso restrito ao supervisor HELP'; end if;
  return query select h.criado_em, h.acao, coalesce(e.nome_exibicao, u.email::text), h.detalhes
    from public.help_auditoria h left join public.help_equipe e on e.usuario_id = h.usuario_id
    left join auth.users u on u.id = h.usuario_id
   where h.atendimento_id = p_atendimento order by h.criado_em desc;
end $$;

revoke all on function public.help_meu_acesso(), public.help_equipe_atendimentos(text), public.help_equipe_conversa(uuid),
  public.help_equipe_responder(uuid,text,boolean), public.help_equipe_atualizar(uuid,text,text,uuid,boolean),
  public.help_equipe_nao_lidos(), public.help_equipe_membros(),
  public.help_equipe_salvar_membro(text,text,text,boolean,text[]), public.help_auditoria_caso(uuid) from public, anon;
grant execute on function public.help_meu_acesso(), public.help_equipe_atendimentos(text), public.help_equipe_conversa(uuid),
  public.help_equipe_responder(uuid,text,boolean), public.help_equipe_atualizar(uuid,text,text,uuid,boolean),
  public.help_equipe_nao_lidos(), public.help_equipe_membros(),
  public.help_equipe_salvar_membro(text,text,text,boolean,text[]), public.help_auditoria_caso(uuid) to authenticated;

-- ═════════════════════════ Rotinas automáticas ═════════════════════════

-- Alerta: caso aberto com a última mensagem da pessoa há mais de 24h, uma vez até a próxima resposta da equipe.
create or replace function public.help_alertar_atrasos()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[];
begin
  with alvo as (
    update public.help_atendimentos a set alerta_atraso_enviado = true
     where a.status <> 'encerrado' and a.ultima_msg_autor = 'pessoa'
       and a.ultima_msg_em < now() - interval '24 hours' and not a.alerta_atraso_enviado
    returning a.id)
  select array_agg(id) into v_ids from alvo;
  if v_ids is null then return 0; end if;
  perform public.help_chamar_aviso(jsonb_build_object('evento','atraso','ids',to_jsonb(v_ids)));
  return coalesce(array_length(v_ids,1),0);
end $$;

-- Limpeza: casos encerrados há 6 meses, limites antigos e auditoria de casos já apagados com mais de 6 meses.
create or replace function public.help_limpeza()
returns integer language plpgsql security definer set search_path = '' as $$
declare v integer;
begin
  delete from public.help_atendimentos where status = 'encerrado' and apagar_em is not null and apagar_em < now();
  get diagnostics v = row_count;
  delete from public.help_limites where janela < now() - interval '2 days';
  delete from public.help_auditoria h where h.criado_em < now() - interval '6 months'
    and (h.atendimento_id is null or not exists (select 1 from public.help_atendimentos a where a.id = h.atendimento_id));
  return v;
end $$;

revoke all on function public.help_alertar_atrasos(), public.help_limpeza() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from cron.job where jobname = 'help-atraso-24h') then perform cron.unschedule('help-atraso-24h'); end if;
  perform cron.schedule('help-atraso-24h', '17 * * * *', 'select public.help_alertar_atrasos()');
  if exists (select 1 from cron.job where jobname = 'help-limpeza-diaria') then perform cron.unschedule('help-limpeza-diaria'); end if;
  perform cron.schedule('help-limpeza-diaria', '23 18 * * *', 'select public.help_limpeza()'); -- 03:23 JST
end $$;
