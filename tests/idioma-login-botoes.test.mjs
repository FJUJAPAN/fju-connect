import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const ler=p=>readFileSync(new URL(p,root),'utf8');
const script=ler('fju-idioma.js');
const CHAVES=['fju_lang','fju_language','fju-connect-lang','fju-gallery-lang','fju-connect-lang-v2'];

function abrir({guardado={},language='pt-BR',userAgent='Mozilla/5.0 (iPhone)'}={}){
 const dados={...guardado},eventos={};
 const ctx={navigator:{language,userAgent},location:{reload(){}},
  localStorage:{getItem:k=>k in dados?dados[k]:null,setItem:(k,v)=>{dados[k]=String(v);}},
  Event,dispatchEvent(){},addEventListener:(tipo,f)=>{eventos[tipo]=f;}};
 ctx.window=ctx;vm.runInNewContext(script,ctx);
 return {idioma:ctx.fjuIdioma,dados,eventos};
}
const iguais=(dados,v)=>CHAVES.forEach(c=>assert.equal(dados[c],v,c));

test('primeira visita segue o idioma do celular',()=>{
 for(const [language,v] of [['pt-BR','pt'],['ja-JP','ja'],['en-US','en'],['vi-VN','ja']]){
  const {idioma,dados}=abrir({language});assert.equal(idioma.atual(),v);iguais(dados,v);assert.equal(idioma.escolhido(),false);
 }
});
test('buscadores continuam vendo o site em japonês',()=>{
 assert.equal(abrir({language:'en-US',userAgent:'Mozilla/5.0 (compatible; Googlebot/2.1)'}).idioma.atual(),'ja');
});
test("o 'ja' que a home antiga gravava sozinha não prende a pessoa no japonês",()=>{
 assert.equal(abrir({guardado:{'fju-connect-lang-v2':'ja'}}).idioma.atual(),'pt');
 assert.equal(abrir({guardado:{'fju-connect-lang-v2':'en'}}).idioma.atual(),'en');
});
test('trocar o idioma em qualquer seletor vale para o site todo',()=>{
 for(const id of ['language','lang']){
  const {idioma,dados,eventos}=abrir();
  eventos.change({target:{tagName:'SELECT',id,value:'ja'}});
  iguais(dados,'ja');assert.equal(idioma.escolhido(),true);
  assert.equal(abrir({guardado:dados}).idioma.atual(),'ja');
 }
});
test('idioma vindo da conta não conta como escolha feita no aparelho',()=>{
 const {idioma,dados,eventos}=abrir();
 idioma.definir('ja',false);
 eventos.change({target:{tagName:'SELECT',id:'language',value:'ja'}});
 iguais(dados,'ja');assert.equal(idioma.escolhido(),false);
});
test('todas as páginas carregam o idioma único antes dos outros scripts da página',()=>{
 for(const p of ['atendimento/index.html','check-in/index.html','encontre-a-fju/index.html','evento/index.html','eventos/index.html','index.html','materia.html','materias.html','polos/hamamatsu/index.html','projetos/index.html','ranking/index.html','regras-pontuacao.html','regras-pontuacao-pt.html','regras-pontuacao-ja.html','regras-pontuacao-en.html','retrospectiva/index.html']){
  const primeiros=[...ler(p).matchAll(/<script\b[^>]*>/g)].map(m=>m[0]).filter(t=>!/novo-endereco/.test(t));
  assert.match(primeiros[0],/src="\/fju-idioma\.js\?v=[\w-]+"><?/,p);
  assert.doesNotMatch(primeiros[0],/defer|async|module/,p);
 }
});
test('home, projetos e atendimento acertam o seletor antes do menu e do login lerem o idioma',()=>{
 for(const p of ['index.html','projetos/index.html','atendimento/index.html'])assert.match(ler(p),/<\/select><script>if\(window\.fjuIdioma\)document\.getElementById\('language'\)\.value=fjuIdioma\.atual\(\);/);
});
test('chegar por /#my-page abre a My Page',()=>{
 const js=ler('my-page-auth.js');
 assert.match(js,/location\.hash==='#my-page'&&!dialog\.open\)void openAccount\(\)/);
 assert.match(js,/addEventListener\('hashchange',openAccountFromHash\)/);
 assert.match(js,/\nopenAccountFromHash\(\);/);
});
test('sem botões que não levam a nada',()=>{
 const home=ler('index.html'),menu=ler('unified-mobile-header.js');
 assert.doesNotMatch(home,/id="fju-notification-toggle"|class="fju-youth-tile"[^>]*data-fju-youth-panel="(saved|interactions)"|data-fju-youth-panel="(saved|interactions)" class="fju-youth-tile"/);
 assert.doesNotMatch(menu,/notifications|staffAccess/);
 assert.doesNotMatch(menu,/\?q=/);
});
