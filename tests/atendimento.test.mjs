import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const root=new URL('../',import.meta.url);
const ler=p=>readFileSync(new URL(p,root),'utf8');
const js=ler('atendimento/atendimento.js');
const html=ler('atendimento/index.html');
const home=ler('index.html');
const selo=ler('atendimento-selo.js');
const sql=ler('supabase/20261216_atendimentos_fale_com_fju_japan.sql');
const aviso=ler('supabase/functions/fju-atendimento-aviso/index.ts');

test('aviso de urgência com o texto pedido e só o telefone da FJU JAPAN',()=>{
 const texto=js.match(/sos:'([^']+)'/)[1].replace(/<[^>]+>/g,'');
 assert.equal(texto,'Se você estiver em perigo ou precisar de ajuda agora, ligue: 110 (polícia), 119 (emergência/ambulância), FJU JAPAN 090-9947-1661.');
 const telefones=[...js.matchAll(/\b0\d{1,3}-\d{2,4}-\d{4}\b/g)].map(m=>m[0]);
 assert.ok(telefones.length>0);
 assert.deepEqual([...new Set(telefones)],['090-9947-1661']);
 const tels=[...new Set([...js.matchAll(/tel:(\d+)/g)].map(m=>m[1]))].sort();
 assert.deepEqual(tels,['09099471661','110','119']);
});

test('aviso aparece antes de enviar e dentro da conversa urgente',()=>{
 assert.match(js,/id="f-sos" hidden>\$\{sosHtml\(false\)\}/);
 assert.match(js,/sos\.hidden=!urg\.checked/);
 assert.match(js,/at\.urgente\?sosHtml\(true\)/);
});

test('os cinco tipos pedidos',()=>{
 assert.match(js,/TIPOS=\['duvida','pedido_ajuda','pedido_oracao','sugestao','problema_site'\]/);
 assert.match(sql,/tipo in \('duvida','pedido_ajuda','pedido_oracao','sugestao','problema_site'\)/);
});

test('respostas sempre como FJU JAPAN, sem nome de quem respondeu',()=>{
 assert.match(js,/<span class="at-who">FJU JAPAN<\/span>/);
 assert.doesNotMatch(js,/autor_id|lida_por|autor_email/);
 assert.match(sql,/grant select \(id, atendimento_id, autor_tipo, texto, interna, created_at, lida_em\) on public\.atendimento_mensagens/);
});

test('sem anexos e sem pontos de gamificação',()=>{
 assert.doesNotMatch(js+html,/type="file"|storage\.from/);
 assert.doesNotMatch(js+sql,/pontos_movimentos|fju_pontos/);
});

test('atalho na My Page e selo no menu',()=>{
 assert.match(home,/id="fju-youth-atendimento-tile"[\s\S]*?href|href="\.\/atendimento\/" class="fju-youth-tile" id="fju-youth-atendimento-tile"/);
 assert.match(home,/data-fju-auth-i18n="youthSupport">Fale com a FJU JAPAN/);
 assert.match(home,/atendimento-selo\.js/);
 assert.match(selo,/fju-app-bottom \[data-fju-account-open\]/);
 assert.match(selo,/fju_minhas_respostas_nao_lidas/);
});

test('página com visual de app',()=>{
 assert.match(html,/user-scalable=no/);
 assert.match(html,/unified-mobile-header\.js/);
 assert.match(html,/auth-leve\.js/);
});

test('RLS: tabelas protegidas e coordenador de polo sem acesso',()=>{
 assert.match(sql,/alter table public\.atendimentos enable row level security/);
 assert.match(sql,/alter table public\.atendimento_mensagens enable row level security/);
 assert.match(sql,/revoke all on public\.atendimentos from anon, authenticated/);
 assert.doesNotMatch(sql,/papel\s*=\s*'coordenador'|fju_acessa_polo/);
 assert.match(sql,/interna = false\s+and exists/);
});

test('alerta de 24h: uma única vez, a cada hora',()=>{
 assert.match(sql,/cron\.schedule\('fju-atendimentos-atraso-24h', '7 \* \* \* \*'/);
 assert.match(sql,/not a\.alerta_atraso_enviado/);
 assert.match(sql,/interval '24 hours'/);
});

test('e-mails só do fjujapao@gmail.com, sem o texto da mensagem e sem senha no código',()=>{
 const contas=[...new Set([...aviso.matchAll(/[\w.+-]+@gmail\.com/g)].map(m=>m[0]))];
 assert.deepEqual(contas,['fjujapao@gmail.com']);
 assert.match(aviso,/Deno\.env\.get\("GMAIL_APP_PASSWORD"\)/);
 assert.doesNotMatch(aviso,/\.texto\b|assunto\b.*at\./);
 assert.doesNotMatch(aviso,/select\([^)]*texto/);
});
