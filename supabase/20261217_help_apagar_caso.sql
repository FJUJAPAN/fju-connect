-- HELP – FJU JAPAN — supervisor apaga um caso agora (pedido da pessoa, teste ou duplicado).
-- Apaga o caso, as mensagens, o vínculo e o acesso (cascade). A auditoria guarda só o registro da exclusão.
create or replace function public.help_equipe_apagar(p_atendimento uuid, p_motivo text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_protocolo text;
begin
  if not public.help_eh_supervisor() then raise exception 'Só o supervisor HELP apaga casos'; end if;
  select protocolo into v_protocolo from public.help_atendimentos where id = p_atendimento;
  if v_protocolo is null then raise exception 'HELP_NAO_ENCONTRADO'; end if;
  delete from public.help_atendimentos where id = p_atendimento;
  delete from public.help_auditoria where atendimento_id = p_atendimento;
  perform public.help_registrar('apagar_caso', null, jsonb_build_object('protocolo', v_protocolo, 'motivo', left(coalesce(p_motivo,''), 200)));
end $$;
revoke all on function public.help_equipe_apagar(uuid, text) from public, anon;
grant execute on function public.help_equipe_apagar(uuid, text) to authenticated;
