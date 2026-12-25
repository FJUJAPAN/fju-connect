-- HELP — e-mail passa a ser opcional para quem escreve sem login.
-- Sem e-mail, a pessoa vê a resposta voltando ao mesmo aparelho ou pelo link que ela copiar.
create or replace function public.help_publico_abrir(p_tema text, p_texto text, p_apelido text default null,
  p_idioma text default 'ja', p_faixa text default null, p_provincia text default null, p_email text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r record;
begin
  select * into r from public.help_criar('publico', null, false, p_tema, p_texto, p_apelido, p_idioma, p_faixa, p_provincia, p_email);
  return jsonb_build_object('protocolo', r.protocolo, 'token', r.token);
end $$;
revoke all on function public.help_publico_abrir(text,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.help_publico_abrir(text,text,text,text,text,text,text) to service_role;
