import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=fileURLToPath(new URL('../',import.meta.url));
const cfg=JSON.parse(readFileSync(join(ROOT,'vercel.json'),'utf8'));
const global=cfg.headers.find(h=>h.source==='/(.*)').headers;
const get=k=>(global.find(h=>h.key.toLowerCase()===k.toLowerCase())||{}).value||'';

test('cabeçalhos de segurança no vercel.json',()=>{
 assert.match(get('Strict-Transport-Security'),/max-age=63072000; includeSubDomains; preload/);
 assert.match(get('Cross-Origin-Opener-Policy'),/same-origin/);
 assert.match(get('Cross-Origin-Embedder-Policy-Report-Only'),/require-corp/);
 const csp=get('Content-Security-Policy');
 for(const d of ["object-src 'none'","frame-ancestors","base-uri 'self'","report-uri /api/csp-report"])assert.ok(csp.includes(d),d);
 assert.doesNotMatch(csp,/cdn\.jsdelivr\.net/);
 assert.match(get('Content-Security-Policy-Report-Only'),/report-uri \/api\/csp-report/);
 assert.match(get('Reporting-Endpoints'),/csp-endpoint="\/api\/csp-report"/);
});

test('security.txt e endpoint de relatórios existem',()=>{
 const txt=readFileSync(join(ROOT,'.well-known/security.txt'),'utf8');
 assert.match(txt,/^Contact: /m);
 assert.match(txt,/^Expires: \d{4}-/m);
 assert.ok(new Date(txt.match(/^Expires: (.+)$/m)[1])>new Date());
 assert.ok(existsSync(join(ROOT,'api/csp-report.js')));
});

test('Supabase carregado do próprio site, sem CDN',()=>{
 assert.ok(existsSync(join(ROOT,'vendor/supabase-js-2.120.0.esm.js')));
 const skip=new Set(['.git','node_modules','vendor','tests','scripts']);
 const walk=d=>readdirSync(d).flatMap(n=>{if(skip.has(n))return[];const p=join(d,n);return statSync(p).isDirectory()?walk(p):/\.(html|js|mjs)$/.test(n)?[p]:[]});
 for(const f of walk(ROOT))assert.doesNotMatch(readFileSync(f,'utf8'),/cdn\.jsdelivr\.net\/npm\/@supabase/,f);
});
