// FJU CONNECT JAPAN — selo de respostas não lidas do "Fale com a FJU JAPAN".
// Mostra o número no atalho da My Page e no botão My Page do menu inferior.
// Avisa na tela quando a FJU JAPAN responde (Supabase Realtime, filtrado pelo próprio jovem + RLS).
import {createClient} from '/vendor/supabase-js-2.120.0.esm.js';

const db=(globalThis.fjuSupabaseClient??=createClient('https://hmacroktklgwkofxsygv.supabase.co','sb_publishable_mdkfafhpqtthwzU8Hf7u9A_rErx3MFJ'));
const TEXTO={pt:'A FJU JAPAN respondeu seu atendimento.',ja:'FJU JAPANから返信がありました。',en:'FJU JAPAN replied to your request.'};
const lang=()=>{try{const v=(localStorage.getItem('fju_lang')||'pt').toLowerCase();return v.startsWith('ja')?'ja':v.startsWith('en')?'en':'pt';}catch{return 'pt';}};

const css=document.createElement('style');
css.id='fju-atendimento-selo-css';
css.textContent=`.fju-selo-host{position:relative}
.fju-atendimento-selo{position:absolute;top:-6px;right:-8px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:#ff2e55;color:#fff;font:800 11px/20px system-ui;text-align:center;box-shadow:0 0 0 2px #fff;pointer-events:none}
.fju-atendimento-selo[hidden]{display:none!important}
.fju-app-bottom [data-fju-account-open]{position:relative}
.fju-app-bottom .fju-atendimento-selo{top:2px;right:calc(50% - 22px)}
#fju-atendimento-toast{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:100000;max-width:min(92vw,420px);padding:12px 16px;border-radius:14px;background:#111b30;color:#fff;border:1px solid #22d3ee66;box-shadow:0 12px 30px #0008;font:700 14px system-ui;cursor:pointer}`;
document.head.append(css);

function selos(){
 const lista=[...document.querySelectorAll('#fju-youth-atendimento-tile .fju-atendimento-selo')];
 const botao=document.querySelector('.fju-app-bottom [data-fju-account-open]');
 if(botao){
  let s=botao.querySelector('.fju-atendimento-selo');
  if(!s){s=document.createElement('span');s.className='fju-atendimento-selo';s.hidden=true;botao.append(s);}
  lista.push(s);
 }
 return lista;
}
function pintar(n){
 for(const s of selos()){s.hidden=!n;s.textContent=n>99?'99+':String(n||'');s.setAttribute('aria-label',n?n+' não lida(s)':'');}
}
function toast(id){
 let box=document.getElementById('fju-atendimento-toast');
 if(!box){box=document.createElement('div');box.id='fju-atendimento-toast';box.setAttribute('role','status');document.body.append(box);}
 box.textContent=TEXTO[lang()];box.hidden=false;
 box.onclick=()=>{location.href='./atendimento/?id='+encodeURIComponent(id);};
 clearTimeout(box._t);box._t=setTimeout(()=>{box.hidden=true;},7000);
}

let uid=null,canal=null,pendente=null;
async function contar(){
 if(!uid){pintar(0);return;}
 if(pendente)return pendente;
 pendente=db.rpc('fju_minhas_respostas_nao_lidas').then(({data,error})=>{if(!error)pintar(Number(data)||0);}).finally(()=>{pendente=null;});
 return pendente;
}
function ligar(novo){
 if(novo===uid)return;
 if(canal){void db.removeChannel(canal);canal=null;}
 uid=novo;
 void contar();
 if(!uid)return;
 canal=db.channel('fju-atendimento-selo-'+uid)
  .on('postgres_changes',{event:'UPDATE',schema:'public',table:'atendimentos',filter:'jovem_id=eq.'+uid},p=>{
   void contar();
   if(p.new?.last_message_from==='nacional')toast(p.new.id);
  }).subscribe();
}

db.auth.getSession().then(({data})=>ligar(data?.session?.user?.id||null));
db.auth.onAuthStateChange((evento,sessao)=>{if(evento==='TOKEN_REFRESHED')return;ligar(sessao?.user?.id||null);});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void contar();});
