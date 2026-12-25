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

## Etapa 2 — Edge Functions (17/12/2026)
- `supabase/functions/help-publico` (sem JWT; protegida por origem, Turnstile e limite por IP):
  `abrir` (exige Turnstile; 5 por hora por IP), `conversa` (120/h), `responder` (30/h).
  Origens aceitas: www.fju.jp, fju.jp, fju-connect.vercel.app e localhost. O IP nunca é guardado, só um hash.
  Se a pessoa informar e-mail, recebe na hora o link pessoal `/help/acompanhar/#p=PROTOCOLO&k=CHAVE`
  (a chave vai depois do `#`, que o navegador não envia a servidores).
- `supabase/functions/help-aviso` (chamada só pelo banco com `FJU_CRON_SECRET`): avisa a equipe de caso novo
  (e-mail + push), o responsável de mensagem nova (push), a pessoa de resposta (e-mail; push se for membro)
  e supervisores/responsáveis de atraso de 24h. Nenhum aviso leva o texto da conversa.
- Remetente: fjujapao@gmail.com. Secrets necessários no Supabase (Edge Functions → Secrets):
  `TURNSTILE_SECRET_KEY` (Cloudflare Turnstile, widget "HELP – FJU JAPAN") e `GMAIL_APP_PASSWORD`
  (senha de app do Gmail da conta fjujapao@gmail.com, também usada pelo "Fale com a FJU JAPAN").
- Site Key pública do Turnstile (vai nas páginas da etapa 3): `0x4AAAAAAGymBMrKSfo-iEe5`.
- Teste do e-mail: `select public.help_chamar_aviso('{"evento":"teste_email"}'::jsonb);`
  e depois `select status_code, content from net._http_response order by id desc limit 1;`
- Testes feitos: origem estranha → 403; ação inválida → 400; protocolo/chave errados → 404;
  abrir sem Turnstile válido → recusado.

## Etapa 3 — páginas públicas (17/12/2026)
- Textos em `scripts/help/textos.ja.json` e `scripts/help/textos.pt.json`; gerador `node scripts/help/gerar-help.mjs`
  (gera `help/**/index.html` e `sitemap.xml`). Depois de mudar um texto, rode o gerador e commite o resultado.
- Páginas: `/help/` e `/help/pt/` (início), `consulta/` (formulário), `acompanhar/` (conversa, `noindex`), `privacidade/`.
  Uma língua não menciona a outra; as versões só se ligam por `hreflang` (x-default = japonês).
- Visitante: formulário com Turnstile → `help-publico`. Membro logado (mesma sessão do FJU Connect): sem Turnstile,
  pode escolher enviar com o nome ou sem se identificar (RPC `help_membro_abrir`); vê os seus casos em `acompanhar/`.
- Tema "carta amarela" em `help/assets/help.css`; zoom liberado; imagens OG por idioma em `help/assets/`.
- `vercel.json`: CSP libera `https://challenges.cloudflare.com` (script e frame); redirecionamentos `/HELP` e `/help/pt`.
- `robots.txt` novo na raiz (com o sitemap); `acompanhar/` e `/atendimento/` fora da indexação.

## Etapa 4 — painel da equipe (fju-connect-admin)
- `admin.fju.jp/help-painel.html`: lista com filtros, conversa, resposta (a pessoa vê "HELP – FJU JAPAN"),
  notas internas, status, prioridade, responsável, histórico de acessos (supervisor), apagar caso (supervisor)
  e aba Equipe (adicionar/desativar pelo e-mail da conta). Tem login próprio para atendentes que não são coordenadores.
- Botão "HELP" no menu do painel (`help-nav.js`), só para a equipe HELP e a Nacional, com selo de não lidos.
- RPC nova `help_equipe_apagar` (`supabase/20261217_help_apagar_caso.sql`), só supervisor; a auditoria guarda o protocolo e o motivo.
- Notificação no celular: cada pessoa da equipe ativa em Ajustes → "Ativar notificações neste aparelho"
  (no iPhone, pelo ícone do painel na tela de início).

## E-mail obrigatório (17/12/2026)
- Quem envia sem login precisa informar o e-mail (formulário, `help-publico` e `help_publico_abrir` recusam sem e-mail).
- Todos os e-mails para o visitante levam o link pessoal direto à conversa (`/help/acompanhar/#p=…&k=…`):
  o de confirmação e os avisos de resposta. Para isso a chave também fica guardada cifrada
  (`help_acessos.token_cifrado`, `pgp_sym_encrypt` com o segredo do Vault); só a função de avisos a decifra
  (`help_chave_para_aviso`, service_role). Casos criados antes desta mudança recebem o aviso sem o link direto.
- Migração: `supabase/20261217_help_email_obrigatorio.sql`.

## Urgência, alertas repetidos e login (25/12/2026) — publicar junto
- `supabase/20261225_help_urgencia_alertas.sql`: termos de crise marcam o caso como `alta`; alerta repete até a resposta
  (urgente: 1h e a cada 1h; normal: 24h e a cada 12h).
- Reimplantar `help-publico` e `help-aviso`.
- Telefone para urgências nas páginas e e-mails: só 090-9947-1661 (decisão da coordenação).
- Privacidade revisada para a APPI. Pendente: revisão por quem conhece a lei japonesa.
