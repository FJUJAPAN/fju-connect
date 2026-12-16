-- HELP – FJU JAPAN — e-mail obrigatório para quem envia sem login, e link direto à conversa em todos os e-mails.
-- A chave de acesso continua guardada como hash (para conferir). Além disso, uma cópia cifrada
-- (pgp_sym_encrypt com o segredo do Vault) permite que só a função de avisos monte o link pessoal
-- nos e-mails de resposta. Ninguém da equipe e nenhuma API pública lê essa coluna.

alter table public.help_acessos add column if not exists token_cifrado bytea;

create or replace function public.help_segredo()
returns text language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'FJU_CRON_SECRET';
$$;
revoke all on function public.help_segredo() from public, anon, authenticated;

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
  insert into public.help_acessos(atendimento_id, token_hash, contato_email, token_cifrado)
  values (atendimento_id, public.help_hash(token), nullif(lower(btrim(p_email)),''),
          extensions.pgp_sym_encrypt(token, public.help_segredo()));
  if p_usuario is not null then
    insert into public.help_vinculos_membro(atendimento_id, usuario_id) values (atendimento_id, p_usuario);
  end if;
  insert into public.help_mensagens(atendimento_id, autor_tipo, texto) values (atendimento_id, 'pessoa', btrim(p_texto));
  perform public.help_chamar_aviso(jsonb_build_object('evento','novo','atendimento_id',atendimento_id));
end $$;
revoke all on function public.help_criar(text,uuid,boolean,text,text,text,text,text,text,text) from public, anon, authenticated;

-- Visitante sem login: e-mail obrigatório.
create or replace function public.help_publico_abrir(p_tema text, p_texto text, p_apelido text default null,
  p_idioma text default 'ja', p_faixa text default null, p_provincia text default null, p_email text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r record;
begin
  if nullif(btrim(coalesce(p_email,'')),'') is null then raise exception 'HELP_EMAIL_OBRIGATORIO'; end if;
  select * into r from public.help_criar('publico', null, false, p_tema, p_texto, p_apelido, p_idioma, p_faixa, p_provincia, p_email);
  return jsonb_build_object('protocolo', r.protocolo, 'token', r.token);
end $$;
revoke all on function public.help_publico_abrir(text,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.help_publico_abrir(text,text,text,text,text,text,text) to service_role;

-- Só a função de avisos (service_role): devolve a chave para montar o link pessoal do e-mail.
create or replace function public.help_chave_para_aviso(p_atendimento uuid)
returns text language sql stable security definer set search_path = '' as $$
  select extensions.pgp_sym_decrypt(x.token_cifrado, public.help_segredo())
    from public.help_acessos x join public.help_atendimentos a on a.id = x.atendimento_id
   where x.atendimento_id = p_atendimento and a.origem = 'publico' and x.token_cifrado is not null;
$$;
revoke all on function public.help_chave_para_aviso(uuid) from public, anon, authenticated;
grant execute on function public.help_chave_para_aviso(uuid) to service_role;
