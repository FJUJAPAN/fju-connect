# Atendimento "Fale com a FJU JAPAN"

Central de atendimento do jovem. Todo atendimento vai **só para a Coordenação Nacional** (papel `nacional`),
que aparece para o jovem sempre como **"FJU JAPAN"**. Coordenadores de polo e outras patentes não têm acesso.

## Onde está
- **Jovem** (`fju-connect`): atalho "Fale com a FJU JAPAN" na My Page → `/atendimento/`
  (`atendimento/atendimento.js`). Selo de respostas não lidas no atalho e no botão My Page do menu (`atendimento-selo.js`).
- **Nacional** (`fju-connect-admin`): botão "Atendimentos" no menu (só para a Nacional, `atendimentos-nav.js`)
  → `atendimentos.html` (`atendimentos.js`). Toast em tempo real a cada novo atendimento, nova mensagem e alerta de 24h.
- **Banco**: `supabase/20261216_atendimentos_fale_com_fju_japan.sql`.
- **E-mail/push**: Edge Function `fju-atendimento-aviso` (`supabase/functions/fju-atendimento-aviso/index.ts`).

## Banco
- `atendimentos` e `atendimento_mensagens`, ambas com RLS.
- Jovem: lê/cria só com `jovem_id = auth.uid()`; só vê mensagens com `interna = false`;
  não vê `autor_id`/`lida_por` (permissão por coluna). Não muda status (só responde; responder num Resolvido reabre).
- Nacional (`fju_eh_nacional()`): lê e escreve tudo. Quem respondeu (`autor_id`) e quem leu (`lida_por`) ficam registrados.
- Tempo real: só a tabela `atendimentos` está na publicação `supabase_realtime` (o RLS filtra quem recebe).
- `pg_cron` `fju-atendimentos-atraso-24h` (a cada hora, minuto 7): atendimentos Abertos com a última mensagem do jovem
  há mais de 24h recebem `alerta_atraso_enviado = true` **uma única vez** e geram e-mail + push para a Nacional.
- Nenhum ponto de gamificação é dado por atendimento.

## E-mail (Gmail)
- Remetente fixo: **fjujapao@gmail.com** (SMTP `smtp.gmail.com:465`; as portas 25/587 são bloqueadas nas Edge Functions).
- A senha de app fica no secret **`GMAIL_APP_PASSWORD`** do Supabase (Edge Functions → Secrets). Nunca no código.
- Nacional: e-mail a cada novo atendimento (tipo, polo, urgente; sem o texto) e no alerta de 24h.
- Jovem: e-mail quando a FJU JAPAN responde (link para a conversa; sem o texto).
- Teste do SMTP (manda um e-mail só para a própria fjujapao@gmail.com), no SQL Editor:
  ```sql
  select public.fju_atendimento_chamar_aviso('{"evento":"teste_email"}'::jsonb);
  select status_code, content from net._http_response order by id desc limit 1;
  ```

## Aviso de urgência
Quando o jovem marca "É urgente", aparece antes de enviar e dentro da conversa:
"Se você estiver em perigo ou precisar de ajuda agora, ligue: 110 (polícia), 119 (emergência/ambulância), FJU JAPAN 090-9947-1661."
Não adicionar outras linhas de apoio.
