// O FJU Connect mudou para www.fju.jp.
// - No navegador: leva direto para o mesmo caminho no endereço novo.
// - No atalho da tela de início (app instalado): mostra como trocar o ícone.
(function(){
 var antigos=['fju-connect.vercel.app','fjujapan.github.io'];
 if(antigos.indexOf(location.hostname)<0)return;
 // Na cópia antiga do GitHub Pages o site fica em /fju-connect/...
 var caminho=location.hostname==='fjujapan.github.io'?location.pathname.replace(/^\/fju-connect(?=\/|$)/,'')||'/':location.pathname;
 var destino='https://www.fju.jp'+caminho+location.search+location.hash;
 var instalado=(window.navigator&&window.navigator.standalone===true)||(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches);
 if(!instalado){location.replace(destino);return;}
 var lang=(navigator.language||'pt').slice(0,2);
 var txt=lang==='ja'?{t:'FJU Connect は新しいアドレスになりました',p:'下のボタンで www.fju.jp を開き、共有ボタン →「ホーム画面に追加」でアイコンを追加し直してください。古いアイコンは削除して大丈夫です。',b:'www.fju.jp を開く'}
  :lang==='en'?{t:'FJU Connect has a new address',p:'Tap below to open www.fju.jp, then Share → "Add to Home Screen" to add the icon again. You can delete this old icon.',b:'Open www.fju.jp'}
  :{t:'O FJU Connect mudou de endereço',p:'Toque no botão abaixo para abrir o www.fju.jp. Depois toque em Compartilhar → "Adicionar à Tela de Início" para criar o ícone novo. Este ícone antigo pode ser apagado.',b:'Abrir www.fju.jp'};
 function mostrar(){
  var box=document.createElement('div');
  box.style.cssText='position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:24px;background:linear-gradient(160deg,#0b2a4f,#572551);color:#fff;font-family:system-ui,-apple-system,sans-serif;text-align:center';
  box.innerHTML='<div style="max-width:420px"><div style="font-size:44px;margin-bottom:12px">✨</div><h1 style="font-size:22px;margin:0 0 12px"></h1><p style="font-size:16px;line-height:1.6;margin:0 0 22px;opacity:.95"></p><a style="display:inline-block;padding:15px 22px;border-radius:14px;background:#fff;color:#0b2a4f;font-weight:800;font-size:16px;text-decoration:none"></a></div>';
  box.querySelector('h1').textContent=txt.t;box.querySelector('p').textContent=txt.p;
  var a=box.querySelector('a');a.textContent=txt.b;a.href=destino;a.target='_blank';a.rel='noopener';
  document.body.appendChild(box);
 }
 if(document.body)mostrar();else document.addEventListener('DOMContentLoaded',mostrar);
})();
