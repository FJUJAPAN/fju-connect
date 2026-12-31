/* FJU JAPAN — idioma único do site.
   Cada página guardava o idioma em um lugar diferente do navegador, por isso ele "se perdia"
   ao mudar de página. Este arquivo decide o idioma uma vez e mantém todos os lugares iguais.
   Precisa carregar no <head>, antes dos outros scripts da página (sem defer/async).
   Ordem: idioma já guardado → idioma do celular → japonês. */
(function(){
 'use strict';
 if(window.fjuIdioma)return;
 var CHAVES=['fju_lang','fju_language','fju-connect-lang','fju-gallery-lang','fju-connect-lang-v2'];
 var ESCOLHA='fju_lang_escolhido';
 function ler(chave){try{return localStorage.getItem(chave);}catch(e){return null;}}
 function gravar(chave,valor){try{localStorage.setItem(chave,valor);}catch(e){}}
 function normalizar(valor){
  var v=String(valor||'').toLowerCase();
  return v==='jp'||v.indexOf('ja')===0?'ja':v.indexOf('pt')===0?'pt':v.indexOf('en')===0?'en':'';
 }
 function doAparelho(){
  // Buscadores (Google etc.) se apresentam em inglês; para eles o site continua em japonês.
  if(/bot|crawl|spider|slurp/i.test(navigator.userAgent||''))return 'ja';
  return normalizar(navigator.language)||'ja';
 }
 function inicial(){
  for(var i=0;i<CHAVES.length;i++){
   var v=normalizar(ler(CHAVES[i]));
   // A home antiga gravava 'ja' sozinha nesta chave: não conta como escolha da pessoa.
   if(v&&!(CHAVES[i]==='fju-connect-lang-v2'&&v==='ja'))return v;
  }
  return doAparelho();
 }
 var atual=inicial();
 function espalhar(){CHAVES.forEach(function(c){gravar(c,atual);});}
 espalhar();
 window.fjuIdioma={
  atual:function(){return atual;},
  // true quando a própria pessoa trocou o idioma neste aparelho.
  escolhido:function(){return ler(ESCOLHA)==='1';},
  definir:function(valor,escolha){
   var v=normalizar(valor);if(!v)return;
   if(escolha!==false&&v!==atual)gravar(ESCOLHA,'1');
   var mudou=v!==atual;atual=v;espalhar();
   if(mudou)window.dispatchEvent(new Event('fju-idioma'));
  }
 };
 // Captura na window: roda antes do código de cada página.
 window.addEventListener('change',function(e){
  var s=e.target;
  if(s&&s.tagName==='SELECT'&&(s.id==='language'||s.id==='lang'))window.fjuIdioma.definir(s.value);
 },true);
 window.addEventListener('click',function(e){
  var alvo=e.target&&e.target.closest&&e.target.closest('[data-checkin-lang],.languages a[href*="regras-pontuacao-"]');
  if(!alvo)return;
  var regra=/regras-pontuacao-(pt|ja|en)/.exec(alvo.getAttribute('href')||'');
  window.fjuIdioma.definir(alvo.getAttribute('data-checkin-lang')||(regra&&regra[1]));
 },true);
 // Voltar pelo navegador mostra a página congelada: recarrega se o idioma mudou em outra página.
 window.addEventListener('pageshow',function(e){
  if(!e.persisted)return;
  var v=normalizar(ler('fju_lang'));
  if(v&&v!==atual)location.reload();
 });
})();
