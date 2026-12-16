# HELP – FJU JAPAN

Atendimento por mensagem, público (sem login) e para membros do FJU Connect.
Endereços: `www.fju.jp/help/` (japonês) e `www.fju.jp/help/pt/` (português) — páginas na etapa 3.

## Etapa 1 — banco e segurança (aplicada em 17/12/2026)
Migração: `supabase/20261217_help_fju_japan.sql`. Nenhuma tabela, função ou política existente foi alterada.

### Tabelas
| Tabela | Conteúdo | Acesso pela API |
| --- | --- | --- |
| `help_atendimentos` | casos (protocolo, tema, idioma, status, prioridade, responsável) — sem dados pessoais | `select` só para a equipe (RLS), para o tempo real do painel |
| `help_mensagens` | mensagens e notas internas | nenhum (só RPC) |
| `help_acessos` | hash da chave do visitante e e-mail de contato | nenhum |
| `help_vinculos_membro` | vínculo do caso com a conta do membro | nenhum |
| `help_equipe` | atendentes e supervisores | nenhum (só RPC) |
| `help_auditoria` | quem abriu/alterou cada caso | nenhum (supervisor lê por RPC) |
| `help_limites` | contador anti-abuso por hash de IP | nenhum |

### Quem vê o quê
- **Visitante sem login**: só pela Edge Function `help-publico` (service_role): `help_publico_abrir`, `help_publico_conversa`, `help_publico_responder`, `help_limite_ok`. Protocolo `HELP-XXXXXX` + chave secreta (só o hash é guardado).
- **Membro**: `help_membro_abrir` (pode escolher `p_identificado = false`), `help_meus_atendimentos`, `help_membro_conversa`, `help_membro_responder`, `help_membro_nao_lidas`.
- **Atendente**: vê casos `novo` sem responsável e os atribuídos a ele. Ao responder um caso novo, assume o caso. Não atribui a outros nem gerencia a equipe.
- **Supervisor** (inclui a Coordenação Nacional automaticamente): vê tudo, atribui, gerencia a equipe (`help_equipe_salvar_membro` por e-mail da conta) e lê a auditoria (`help_auditoria_caso`).
- **Coordenadores de polo**: nenhum acesso.
- A pessoa vê a equipe sempre como **"HELP – FJU JAPAN"** e nunca vê notas internas.
- A equipe vê nome/polo do membro só quando ele escolheu se identificar. O e-mail de contato ninguém da equipe vê (só a Edge Function de aviso).

### Rotinas (pg_cron)
- `help-atraso-24h` (minuto 17 de cada hora): caso aberto com a última mensagem da pessoa há mais de 24h → aviso para a equipe (uma vez até a próxima resposta).
- `help-limpeza-diaria` (03:23 JST): apaga casos encerrados há 6 meses, limites antigos e auditoria órfã com mais de 6 meses.

### Avisos
`help_chamar_aviso` chama a Edge Function `help-aviso` (etapa 2) com o segredo `FJU_CRON_SECRET` do Vault. Enquanto a função não existir, a chamada falha em silêncio e não afeta o atendimento.

### Testes de permissão (feitos em produção dentro de transação desfeita)
31 verificações aprovadas: formato do protocolo, chave errada bloqueada, chave não guardada em claro, membro só vê os próprios casos, tabelas protegidas, outro membro bloqueado, coordenador de polo sem acesso, atendente com visão restrita, atendente não atribui a outros nem gerencia equipe, visitante não vê nota interna nem nome da equipe, Nacional supervisora, exclusão em 6 meses ao encerrar, reabertura ao responder, auditoria, limite anti-abuso, `anon` sem acesso direto a nada.
