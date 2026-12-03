-- Adiciona Pastor como categoria de conta da igreja.
-- Não concede perfil administrativo nem cria ficha de jovem.
begin;
alter table public.fju_contas_grupos_igreja
  drop constraint if exists fju_contas_grupos_igreja_grupo_check;
alter table public.fju_contas_grupos_igreja
  add constraint fju_contas_grupos_igreja_grupo_check
  check (grupo in ('FTU','Calebe','EVG','Obreiros','Membros','Pastor'));
create or replace function public.fju_cadastrar_grupo_igreja(p_nome text,p_grupo text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null
     or coalesce((select email_confirmed_at is not null from auth.users where id=auth.uid()),false)=false
  then raise exception 'Confirme seu e-mail para concluir o cadastro'; end if;
  if char_length(btrim(coalesce(p_nome,''))) not between 2 and 120
     or p_grupo is null
     or p_grupo not in ('FTU','Calebe','EVG','Obreiros','Membros','Pastor')
  then raise exception 'Nome ou grupo inválido'; end if;
  if exists (select 1 from public.fju_vinculos_conta_jovem where usuario_id=auth.uid() and ativo)
     or exists (select 1 from public.fju_inscricoes_jovens where usuario_id=auth.uid())
     or exists (select 1 from public.fju_perfis where usuario_id=auth.uid() and ativo and papel in ('coordenador','nacional'))
  then raise exception 'Esta conta já possui vínculo com a FJU'; end if;
  insert into public.fju_contas_grupos_igreja(usuario_id,nome,grupo)
  values(auth.uid(),btrim(p_nome),p_grupo)
  on conflict(usuario_id) do nothing;
end;
$$;
revoke all on function public.fju_cadastrar_grupo_igreja(text,text) from public,anon;
grant execute on function public.fju_cadastrar_grupo_igreja(text,text) to authenticated;
commit;
