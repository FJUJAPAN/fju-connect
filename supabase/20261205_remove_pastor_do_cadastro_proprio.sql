-- Pastor deixa de ser opção no cadastro do site: só o Nacional define, pela patente Pastor na ficha.
alter table public.fju_contas_grupos_igreja drop constraint if exists fju_contas_grupos_igreja_grupo_check;
alter table public.fju_contas_grupos_igreja add constraint fju_contas_grupos_igreja_grupo_check
  check (grupo in ('FTU','Calebe','EVG','Obreiros','Membros'));
-- fju_cadastrar_grupo_igreja: p_grupo not in ('FTU','Calebe','EVG','Obreiros','Membros')
