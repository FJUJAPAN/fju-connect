// FJU CONNECT — Carteirinha digital com QR de check-in.
// Aparece no My Page, logo abaixo do cartão do membro. O QR leva um código secreto
// que só o coordenador consegue usar (no painel) para registrar a presença.
import {createClient} from '/vendor/supabase-js-2.120.0.esm.js';
const db=(globalThis.fjuSupabaseClient??=createClient('https://hmacroktklgwkofxsygv.supabase.co','sb_publishable_mdkfafhpqtthwzU8Hf7u9A_rErx3MFJ'));
const $=id=>document.getElementById(id);
const lang=()=>{const v=(localStorage.getItem('fju_lang')||localStorage.getItem('fju_language')||document.documentElement.lang||'pt').toLowerCase();return v.startsWith('ja')?'ja':v.startsWith('en')?'en':'pt'};
const T={
 pt:{btn:'Minha carteirinha · QR de check-in',retro:'Minha retrospectiva',titulo:'Carteirinha FJU',mostre:'Mostre este QR ao coordenador na entrada da igreja.',id:'ID FJU',polo:'Polo',patente:'Patente',renovar:'Gerar novo código',renovarQ:'Gerar um novo código? O QR antigo deixa de funcionar.',fechar:'Fechar',erro:'Não foi possível abrir a carteirinha agora.',dica:'Dica: aumente o brilho da tela.',sem:'Ficha ainda não vinculada'},
 ja:{btn:'会員証・チェックインQR',retro:'年間まとめ',titulo:'FJU 会員証',mostre:'教会の入口でコーディネーターにこのQRを見せてください。',id:'FJU ID',polo:'教会',patente:'階級',renovar:'新しいコードを作成',renovarQ:'新しいコードを作成しますか？古いQRは使えなくなります。',fechar:'閉じる',erro:'会員証を開けませんでした。',dica:'画面を明るくすると読み取りやすくなります。',sem:'名簿と未連携'},
 en:{btn:'My card · check-in QR',retro:'My year in review',titulo:'FJU Card',mostre:'Show this QR to the coordinator at the church entrance.',id:'FJU ID',polo:'Church',patente:'Rank',renovar:'Generate new code',renovarQ:'Generate a new code? The old QR will stop working.',fechar:'Close',erro:'Could not open your card right now.',dica:'Tip: turn up your screen brightness.',sem:'Record not linked yet'}
};
const t=()=>T[lang()];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let libQR=null;
function carregarQR(){
 if(window.qrcode)return Promise.resolve(window.qrcode);
 return libQR??=new Promise((ok,erro)=>{const s=document.createElement('script');s.src=new URL('./vendor/qrcode-generator.js?v=1',import.meta.url).href;s.onload=()=>ok(window.qrcode);s.onerror=erro;document.head.append(s);});
}
function estilo(){
 if($('fju-cart-style'))return;
 const st=document.createElement('style');st.id='fju-cart-style';
 st.textContent=`#fju-cart-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin:12px 0 4px;padding:13px 16px;border:0;border-radius:16px;font:800 15px system-ui;color:#fff;cursor:pointer;background:linear-gradient(100deg,#8b5cf6,#3b82f6 55%,#22d3ee);box-shadow:0 0 0 1px #8b5cf640,0 10px 30px -10px #8b5cf6aa}
#fju-retro-btn{display:block;text-align:center;margin:8px 0 4px;padding:12px 16px;border-radius:16px;font:800 14px system-ui;color:#f4f2ff!important;text-decoration:none;background:#171329;border:1px solid #8b5cf677;box-shadow:inset 3px 0 0 #ff2e55}
#fju-cart{position:fixed;inset:0;z-index:99999;display:grid;box-sizing:border-box;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;color:#f4f2ff;overflow:auto;place-items:center;padding:18px;background:#06050bf2;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
#fju-cart .c{width:min(380px,100%);border-radius:26px;padding:20px 20px 18px;color:#f4f2ff;background:radial-gradient(circle at 90% 0,#8b5cf655,transparent 55%),radial-gradient(circle at 0 100%,#22d3ee26,transparent 55%),linear-gradient(160deg,#1b1533,#0b0915);border:1px solid #8b5cf677;box-shadow:inset 3px 0 0 #ff2e55,0 30px 80px -20px #8b5cf6aa;font-family:system-ui,-apple-system,sans-serif}
#fju-cart .top{display:flex;justify-content:space-between;align-items:center;font:700 11px ui-monospace,Menlo,monospace;letter-spacing:.16em;color:#a7a2c4}
#fju-cart .top b{color:#f4f2ff;letter-spacing:.2em}#fju-cart .top b i{color:#ff2e55;font-style:normal}
#fju-cart h2{margin:14px 0 2px;font:700 22px/1.15 ui-monospace,"SF Mono",Menlo,monospace;letter-spacing:-.03em}
#fju-cart .meta{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0 14px}
#fju-cart .meta div{background:#06050b80;border:1px solid #2a2342;border-radius:12px;padding:8px}
#fju-cart .meta small{display:block;font:600 10px ui-monospace,Menlo,monospace;letter-spacing:.12em;color:#a7a2c4;text-transform:uppercase}
#fju-cart .meta span{display:block;font-weight:800;font-size:14px;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#fju-cart .qr{background:#fff;border-radius:18px;padding:14px;display:grid;place-items:center;box-shadow:0 0 0 4px #22d3ee33,0 0 40px #22d3ee44}
#fju-cart .qr img{width:100%;max-width:260px;height:auto;image-rendering:pixelated;display:block}
#fju-cart p{margin:12px 0 0;text-align:center;font-size:13.5px;color:#c9c5e2}#fju-cart p.d{font-size:12px;color:#a7a2c4;margin-top:4px}
#fju-cart .ac{display:flex;gap:8px;margin-top:14px}#fju-cart .ac button{flex:1;padding:11px;border-radius:12px;font:700 13px system-ui;cursor:pointer;border:1px solid #3b3160;background:#171329;color:#f4f2ff}
#fju-cart .ac button.x{background:linear-gradient(100deg,#8b5cf6,#3b82f6 55%,#22d3ee);border:0;color:#fff}`;
 document.head.append(st);
}
async function abrir(renovar=false){
 estilo();const L=t();
 let ov=$('fju-cart');if(!ov){ov=document.createElement('dialog');ov.id='fju-cart';ov.setAttribute('data-n-keep','');ov.setAttribute('aria-label',L.titulo);ov.addEventListener('close',()=>ov.remove());document.body.append(ov);}
 // A My Page é um <dialog> modal: só outro modal aparece por cima dela.
 if(!ov.open)ov.showModal();
 ov.innerHTML='<div class="c"><p>…</p></div>';
 try{
  const [{data,error}]=await Promise.all([db.rpc('fju_minha_carteirinha',{p_renovar:renovar}),carregarQR()]);
  if(error||!data)throw error||new Error('sem dados');
  const q=window.qrcode(0,'M');q.addData(data.qr);q.make();
  const img=q.createDataURL(8,2);
  const num=data.numero!=null?String(data.numero).padStart(4,'0'):'—';
  ov.innerHTML=`<div class="c"><div class="top"><b>FJU<i>.</i> JAPAN</b><span>${esc(L.titulo)}</span></div>
   <h2>${esc(data.nome||L.sem)}</h2>
   <div class="meta"><div><small>${esc(L.id)}</small><span>#${esc(num)}</span></div><div><small>${esc(L.polo)}</small><span>${esc(data.polo||'—')}</span></div><div><small>${esc(L.patente)}</small><span>${esc(data.patente?(data.patente.toLowerCase()==='cpo'?'CPO':data.patente[0].toUpperCase()+data.patente.slice(1)):'—')}</span></div></div>
   <div class="qr"><img alt="QR" src="${img}"></div>
   <p>${esc(L.mostre)}</p><p class="d">${esc(L.dica)}</p>
   <div class="ac"><button type="button" data-a="r">${esc(L.renovar)}</button><button type="button" class="x" data-a="f">${esc(L.fechar)}</button></div></div>`;
 }catch{ov.innerHTML=`<div class="c"><p>${esc(L.erro)}</p><div class="ac"><button type="button" class="x" data-a="f">${esc(L.fechar)}</button></div></div>`;}
 ov.onclick=e=>{const a=e.target.closest('[data-a]')?.dataset.a;if(e.target===ov||a==='f')ov.close();else if(a==='r'&&confirm(t().renovarQ))abrir(true);};
 ov.querySelector('[data-a="f"]')?.focus();
}
function colocar(){
 const card=$('fju-member-collectible');
 if(!card||card.hidden){$('fju-cart-btn')?.remove();$('fju-retro-btn')?.remove();return;}
 if($('fju-cart-btn'))return;
 estilo();const b=document.createElement('button');b.type='button';b.id='fju-cart-btn';b.setAttribute('data-n-keep','');b.textContent='🎫 '+t().btn;b.addEventListener('click',()=>abrir());
 const r=document.createElement('a');r.id='fju-retro-btn';r.setAttribute('data-n-keep','');r.href='./retrospectiva/';r.textContent='✨ '+t().retro+' '+new Date().getFullYear();
 card.after(b,r);
}
$('fju-youth-card-tile')?.addEventListener('click',()=>abrir());
new MutationObserver(colocar).observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden'],childList:true});
colocar();
