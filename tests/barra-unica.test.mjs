import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const ler=p=>readFileSync(new URL(p,root),'utf8');
const PAGINAS=['index.html','materia.html','materias.html','atendimento/index.html','check-in/index.html','encontre-a-fju/index.html','evento/index.html','eventos/index.html','polos/hamamatsu/index.html','projetos/index.html','ranking/index.html','retrospectiva/index.html'];
const barra=ler('fju-barra.js');

test('todas as páginas usam a mesma barra, na mesma versão, e nenhuma tem barra própria',()=>{
 const versoes=new Set();
 for(const p of PAGINAS){
  const html=ler(p),m=html.match(/<script src="\/fju-barra\.js\?v=([\w-]+)"><\/script>/);
  assert.ok(m,p+' sem fju-barra.js');versoes.add(m[1]);
  assert.doesNotMatch(html,/<nav class="(fju-app-bottom|bottom)"/,p);
 }
 assert.equal(versoes.size,1);
});
test('itens e ordem da barra: Início, Eventos, Check-in, Polos, My Page',()=>{
 assert.deepEqual([...barra.matchAll(/\{id:'(\w+)'/g)].map(m=>m[1]),['inicio','eventos','checkin','polos','mypage']);
 for(const l of ['pt','ja','en'])assert.equal([...barra.matchAll(new RegExp(`${l}:'[^']+',?`,'g'))].length,6,l);
});
test('menu do topo não repete o que já está na barra',()=>{
 const menu=ler('unified-mobile-header.js').match(/if\(action==='menu'\).*/)[0];
 assert.doesNotMatch(menu,/eventos\/|encontre-a-fju|check-in|#my-page/);
 for(const d of ['ranking/','materias.html','projetos/','atendimento/','help/','admin.fju.jp'])assert.ok(menu.includes(d),d);
});
test('campos fixos no rodapé ficam acima da barra',()=>{
 assert.match(ler('atendimento/atendimento.css'),/\.at-compose\{position:sticky;bottom:var\(--fju-barra,0px\)/);
 assert.match(ler('materias.html'),/bottom:calc\(22px \+ var\(--fju-barra,0px\)\)/);
});
