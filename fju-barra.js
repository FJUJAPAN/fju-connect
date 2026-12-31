/* FJU JAPAN — barra de baixo única do site (celular).
   É o ÚNICO lugar onde ela existe: para mudar itens, ordem, nomes ou visual, mude aqui.
   Nenhuma página deve ter a própria barra. O idioma vem de fju-idioma.js. */
(function(){
 'use strict';
 if(document.getElementById('fju-barra'))return;
 var base=new URL('./',document.currentScript.src);
 var ITENS=[
  {id:'inicio',href:'',pt:'Início',ja:'ホーム',en:'Home',icone:'<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 21v-8h6v8"/>'},
  {id:'eventos',href:'eventos/',pt:'Eventos',ja:'イベント',en:'Events',icone:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>'},
  {id:'checkin',href:'check-in/',pt:'Check-in',ja:'チェックイン',en:'Check-in',icone:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'},
  {id:'polos',href:'encontre-a-fju/',pt:'Polos',ja:'拠点',en:'Locations',icone:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>'},
  {id:'mypage',href:'#my-page',pt:'My Page',ja:'マイページ',en:'My Page',icone:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'}
 ];
 var caminho=location.pathname.slice(base.pathname.length).replace(/index\.html$/,'');
 var home=caminho==='';
 var aqui=home?'inicio':/^(eventos|evento)\//.test(caminho)?'eventos':/^check-in\//.test(caminho)?'checkin':/^(encontre-a-fju|polos)\//.test(caminho)?'polos':/^(atendimento|retrospectiva)\//.test(caminho)?'mypage':'';

 var css=document.createElement('style');css.id='fju-barra-css';
 css.textContent=':root{--fju-barra:0px}'
 +'@media(max-width:740px){:root{--fju-barra:calc(66px + env(safe-area-inset-bottom,0px))}html body{padding-bottom:calc(var(--fju-barra) + 16px)!important}}'
 +'#fju-barra{position:fixed;left:0;right:0;bottom:0;z-index:9000;box-sizing:border-box;display:flex;align-items:stretch;margin:0;padding:9px 6px calc(9px + env(safe-area-inset-bottom,0px));border-top:1px solid #ffffff24;box-shadow:0 -5px 24px #0004;font-family:system-ui,sans-serif}'
 +'#fju-barra a{position:relative;display:flex;flex:1 1 0;min-width:0;min-height:46px;flex-direction:column;align-items:center;justify-content:center;gap:4px;margin:0;padding:0;background:none!important;border:0;border-radius:8px;box-shadow:none!important;color:#bfc8df!important;font:700 10px/1.3 system-ui,sans-serif;letter-spacing:normal;text-align:center;text-decoration:none;white-space:nowrap}'
 +'#fju-barra a[aria-current]{color:#22d3ee!important}'
 +'#fju-barra a:focus-visible{outline:2px solid #22d3ee;outline-offset:-2px}'
 +'#fju-barra svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}'
 +'#fju-barra img{width:24px;height:24px;margin:-1px 0;border:1.5px solid currentColor;border-radius:50%;object-fit:cover}'
 // No computador só o Check-in usa a barra: a página não tem outro menu.
 +'@media(min-width:741px){#fju-barra:not(.sempre){display:none}}';
 document.head.append(css);

 var nav=document.createElement('nav');
 nav.id='fju-barra';nav.className='fju-app-bottom'+(aqui==='checkin'?' sempre':'');
 ITENS.forEach(function(item){
  var a=document.createElement('a');a.dataset.barra=item.id;
  // Na home, "#my-page" é aberto por my-page-auth.js sem recarregar a página.
  a.setAttribute('href',home&&item.id==='mypage'?'#my-page':home&&item.id==='inicio'?'#inicio':new URL(item.href,base).pathname+new URL(item.href,base).hash);
  if(item.id===aqui)a.setAttribute('aria-current',item.id==='mypage'?'true':'page');
  a.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+item.icone+'</svg><span></span>';
  nav.append(a);
 });
 function nomes(){
  var l=window.fjuIdioma?window.fjuIdioma.atual():'pt';
  nav.setAttribute('aria-label',{pt:'Menu principal',ja:'メインメニュー',en:'Main menu'}[l]);
  ITENS.forEach(function(item,i){nav.children[i].querySelector('span').textContent=item[l];});
 }
 nomes();window.addEventListener('fju-idioma',nomes);
 document.body.append(nav);
})();
