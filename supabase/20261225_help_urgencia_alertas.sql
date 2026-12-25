-- HELP – FJU JAPAN — marca mensagens de crise como urgentes e repete o alerta até haver resposta.
-- Não substitui a leitura humana: a lista de termos pega só as formas mais comuns.

create or replace function public.help_texto_urgente(p_texto text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_texto,'') ~* ('(死にた|死にたく|しにたい|死のう|消えたい|消えてしまいたい|きえたい|自殺|じさつ|生きていたくない|生きたくない|'
    || '生きるのが(つら|辛)|リスカ|自傷|首を(吊|つ)|飛び降り|楽になりたい|shinitai|kietai|jisatsu|'
    || 'quero (muito )?morrer|queria morrer|vontade de morrer|me matar|vou me matar|me mato|suic[ií]d|tirar (a )?minha (própria )?vida|'
    || 'n[aã]o (quero|aguento) mais viver|me cortar|me cortando|kill myself|want to die|wanting to die|wanna die|end my life|suicid|hurt myself|self.?harm)');
$$;
revoke all on function public.help_texto_urgente(text) from public, anon, authenticated;

create or replace function public.help_marcar_urgencia()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.autor_tipo = 'pessoa' and public.help_texto_urgente(new.texto) then
    update public.help_atendimentos set prioridade = 'alta' where id = new.atendimento_id;
  end if;
  return new;
end $$;
revoke all on function public.help_marcar_urgencia() from public, anon, authenticated;

drop trigger if exists help_urgencia on public.help_mensagens;
create trigger help_urgencia after insert on public.help_mensagens
  for each row execute function public.help_marcar_urgencia();

alter table public.help_atendimentos add column if not exists ultimo_alerta_em timestamptz;

-- Espera contada a partir da primeira mensagem ainda sem resposta (escrever de novo não adia o alerta).
-- Urgente: após 1h, repetindo a cada 1h. Normal: após 24h, repetindo a cada 12h.
create or replace function public.help_alertar_atrasos()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[];
begin
  with espera as (
    select a.id, a.prioridade,
      (select min(m.criado_em) from public.help_mensagens m
        where m.atendimento_id = a.id and m.autor_tipo = 'pessoa'
          and m.criado_em > coalesce((select max(e.criado_em) from public.help_mensagens e
                where e.atendimento_id = a.id and e.autor_tipo = 'equipe' and not e.interna), '-infinity'::timestamptz)) as desde
      from public.help_atendimentos a
     where a.status <> 'encerrado' and a.ultima_msg_autor = 'pessoa'),
  alvo as (
    update public.help_atendimentos a set alerta_atraso_enviado = true, ultimo_alerta_em = now()
      from espera s
     where a.id = s.id
       and s.desde < now() - (case when s.prioridade = 'alta' then interval '1 hour' else interval '24 hours' end)
       and (a.ultimo_alerta_em is null or a.ultimo_alerta_em < s.desde
            -- folga de 1 minuto para o horário do agendador
            or a.ultimo_alerta_em < now() - (case when s.prioridade = 'alta' then interval '59 minutes' else interval '719 minutes' end))
    returning a.id)
  select array_agg(id) into v_ids from alvo;
  if v_ids is null then return 0; end if;
  perform public.help_chamar_aviso(jsonb_build_object('evento','atraso','ids',to_jsonb(v_ids)));
  return coalesce(array_length(v_ids,1),0);
end $$;
revoke all on function public.help_alertar_atrasos() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from cron.job where jobname = 'help-atraso-24h') then perform cron.unschedule('help-atraso-24h'); end if;
  perform cron.schedule('help-atraso-24h', '*/15 * * * *', 'select public.help_alertar_atrasos()');
end $$;

-- Atendimento também em inglês.
alter table public.help_atendimentos drop constraint if exists help_atendimentos_idioma_check;
alter table public.help_atendimentos add constraint help_atendimentos_idioma_check check (idioma in ('ja','pt','en'));
