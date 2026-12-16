-- HELP – FJU JAPAN — correção: a Edge Function help-aviso (service_role) precisa ler estas tabelas para montar os avisos.
-- Neste projeto o service_role não recebe permissão automática nas tabelas novas.
grant select on public.help_atendimentos, public.help_equipe, public.help_vinculos_membro, public.help_acessos to service_role;
