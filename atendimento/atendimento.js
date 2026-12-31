// FJU CONNECT JAPAN — Fale com a FJU JAPAN (atendimento do jovem).
// Tudo vai só para a Coordenação Nacional, que aparece aqui sempre como "FJU JAPAN".
// O acesso é protegido no banco (RLS): o jovem só lê os próprios atendimentos e nunca vê notas internas.
// Nenhum ponto de gamificação é dado por atendimento.
import {createClient} from '/vendor/supabase-js-2.120.0.esm.js';

const db=(globalThis.fjuSupabaseClient??=createClient('https://hmacroktklgwkofxsygv.supabase.co','sb_publishable_mdkfafhpqtthwzU8Hf7u9A_rErx3MFJ'));
const LOGO='/app-icon.svg';
export const TEL_FJU='090-9947-1661';
export const TIPOS=['duvida','pedido_ajuda','pedido_oracao','sugestao','problema_site'];

const T={
 pt:{title:'Fale com a FJU JAPAN',lead:'Mande sua dúvida, pedido de ajuda ou mensagem. Quem responde é a FJU JAPAN.',novo:'Novo atendimento',vazio:'Você ainda não abriu nenhum atendimento.',voltar:'‹ Voltar',
  tipo:'Tipo',assunto:'Assunto',mensagem:'Mensagem',urgente:'É urgente',enviar:'Enviar',enviando:'Enviando…',escolha:'Escolha o tipo',
  tipos:{duvida:'Dúvida',pedido_ajuda:'Pedido de ajuda',pedido_oracao:'Pedido de oração',sugestao:'Sugestão',problema_site:'Problema no site'},
  status:{aberto:'Aberto',em_andamento:'Em andamento',resolvido:'Resolvido'},urg:'Urgente',
  sosTitulo:'Precisa de ajuda agora?',
  sos:'Se você estiver em perigo ou precisar de ajuda agora, ligue: <a href="tel:110">110</a> (polícia), <a href="tel:119">119</a> (emergência/ambulância), FJU JAPAN <a href="tel:09099471661">090-9947-1661</a>.',
  escrever:'Escreva uma mensagem…',resolvidoNota:'Este atendimento foi marcado como resolvido. Se você escrever de novo, ele volta a ficar aberto.',
  login:'Entre na sua conta pela <a href="../#my-page">My Page</a> para falar com a FJU JAPAN.',semFicha:'Sua conta ainda não está ligada a uma ficha de jovem. Fale com o coordenador do seu polo.',
  erro:'Não foi possível carregar. Tente novamente.',erroEnviar:'Não foi possível enviar. Tente novamente.',faltando:'Preencha o tipo, o assunto e a mensagem.',
  nova:'A FJU JAPAN respondeu seu atendimento.',naoEncontrado:'Atendimento não encontrado.',hoje:'Hoje',ontem:'Ontem',ultima:'Última mensagem'},
 ja:{title:'FJU JAPANに相談',lead:'質問・相談・メッセージを送れます。返信するのはFJU JAPANです。',novo:'新しい相談',vazio:'まだ相談はありません。',voltar:'‹ 戻る',
  tipo:'種類',assunto:'件名',mensagem:'メッセージ',urgente:'緊急です',enviar:'送信',enviando:'送信中…',escolha:'種類を選択',
  tipos:{duvida:'質問',pedido_ajuda:'助けてほしい',pedido_oracao:'お祈りのお願い',sugestao:'提案',problema_site:'サイトの不具合'},
  status:{aberto:'受付中',em_andamento:'対応中',resolvido:'解決済み'},urg:'緊急',
  sosTitulo:'今すぐ助けが必要ですか？',
  sos:'危険な状況にある場合や今すぐ助けが必要な場合は、電話してください：<a href="tel:110">110</a>（警察）、<a href="tel:119">119</a>（救急）、FJU JAPAN <a href="tel:09099471661">090-9947-1661</a>。',
  escrever:'メッセージを入力…',resolvidoNota:'この相談は解決済みです。もう一度書くと、受付中に戻ります。',
  login:'<a href="../#my-page">My Page</a>からログインしてください。',semFicha:'アカウントがまだ青年名簿と連携されていません。所属教会のコーディネーターに連絡してください。',
  erro:'読み込めませんでした。もう一度お試しください。',erroEnviar:'送信できませんでした。もう一度お試しください。',faltando:'種類・件名・メッセージを入力してください。',
  nova:'FJU JAPANから返信がありました。',naoEncontrado:'相談が見つかりません。',hoje:'今日',ontem:'昨日',ultima:'最新メッセージ'},
 en:{title:'Talk to FJU JAPAN',lead:'Send your question, request for help or message. FJU JAPAN will reply.',novo:'New request',vazio:'You have not opened any request yet.',voltar:'‹ Back',
  tipo:'Type',assunto:'Subject',mensagem:'Message',urgente:'This is urgent',enviar:'Send',enviando:'Sending…',escolha:'Choose the type',
  tipos:{duvida:'Question',pedido_ajuda:'Request for help',pedido_oracao:'Prayer request',sugestao:'Suggestion',problema_site:'Website problem'},
  status:{aberto:'Open',em_andamento:'In progress',resolvido:'Resolved'},urg:'Urgent',
  sosTitulo:'Need help right now?',
  sos:'If you are in danger or need help right now, call: <a href="tel:110">110</a> (police), <a href="tel:119">119</a> (emergency/ambulance), FJU JAPAN <a href="tel:09099471661">090-9947-1661</a>.',
  escrever:'Write a message…',resolvidoNota:'This request was marked as resolved. If you write again, it will be reopened.',
  login:'Sign in through <a href="../#my-page">My Page</a> to talk to FJU JAPAN.',semFicha:'Your account is not linked to a youth record yet. Please talk to your church coordinator.',
  erro:'Could not load. Please try again.',erroEnviar:'Could not send. Please try again.',faltando:'Fill in the type, subject and message.',
  nova:'FJU JAPAN replied to your request.',naoEncontrado:'Request not found.',hoje:'Today',ontem:'Yesterday',ultima:'Last message'}
};
let lang=(()=>{try{const v=(localStorage.getItem('fju_lang')||localStorage.getItem('fju_language')||'pt').toLowerCase();return v.startsWith('ja')?'ja':v.startsWith('en')?'en':'pt';}catch{return 'pt';}})();
const t=()=>T[lang]||T.pt;
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const locale=()=>lang==='ja'?'ja-JP':lang==='en'?'en-US':'pt-BR';
const hora=d=>new Date(d).toLocaleTimeString(locale(),{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tokyo'});
function quando(d){
 const x=new Date(d),hoje=new Date(),k=v=>v.toLocaleDateString('en-CA',{timeZone:'Asia/Tokyo'});
 const ontem=new Date(Date.now()-864e5);
 if(k(x)===k(hoje))return t().hoje+' '+hora(d);
 if(k(x)===k(ontem))return t().ontem+' '+hora(d);
 return x.toLocaleDateString(locale(),{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Tokyo'})+' '+hora(d);
}
const dia=d=>{const x=new Date(d),k=v=>v.toLocaleDateString('en-CA',{timeZone:'Asia/Tokyo'});if(k(x)===k(new Date()))return t().hoje;if(k(x)===k(new Date(Date.now()-864e5)))return t().ontem;return x.toLocaleDateString(locale(),{day:'2-digit',month:'long',timeZone:'Asia/Tokyo'});};

const status=$('#at-status'),view=$('#at-view'),toastBox=$('#at-toast');
let user=null,canal=null,atual=null,lista=[],toastTimer=0;
const sosHtml=fixo=>`<div class="at-sos${fixo?' fixo':''}" role="alert"><strong>${esc(t().sosTitulo)}</strong>${t().sos}</div>`;

function msg(html){view.hidden=true;status.hidden=false;status.innerHTML=html;}
function toast(texto,onClick){toastBox.textContent=texto;toastBox.hidden=false;toastBox.onclick=()=>{toastBox.hidden=true;onClick?.();};clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastBox.hidden=true,6000);try{navigator.vibrate?.(80);}catch{}}

function irPara(id){const u=new URL(location.href);if(id)u.searchParams.set('id',id);else u.searchParams.delete('id');u.searchParams.delete('novo');history.pushState({},'',u);rota();}
function irNovo(){const u=new URL(location.href);u.searchParams.delete('id');u.searchParams.set('novo','1');history.pushState({},'',u);rota();}

async function rota(){
 const p=new URLSearchParams(location.search);
 if(p.get('id'))return abrirConversa(p.get('id'));
 if(p.get('novo'))return formNovo();
 return mostrarLista();
}

async function mostrarLista(){
 atual=null;
 const {data,error}=await db.rpc('fju_meus_atendimentos');
 if(error){msg(esc(t().erro));return;}
 lista=data||[];
 status.hidden=true;view.hidden=false;
 view.innerHTML=`<div class="at-top"><h1>${esc(t().title)}</h1></div><p class="at-lead">${esc(t().lead)}</p>
 <button type="button" class="at-btn full" id="at-novo">＋ ${esc(t().novo)}</button>
 ${lista.length?`<div class="at-list">${lista.map(a=>`<button type="button" class="at-item" data-id="${esc(a.id)}">
  <img src="${LOGO}" alt="">
  <span><strong>${esc(a.assunto)}</strong><small>${esc(t().tipos[a.tipo]||a.tipo)} · ${esc(t().ultima)}: ${esc(quando(a.last_message_at))}</small></span>
  <span class="at-meta"><span class="at-chip ${esc(a.status)}">${esc(t().status[a.status]||a.status)}</span>${a.urgente?`<span class="at-chip urgente">${esc(t().urg)}</span>`:''}${a.nao_lidas?`<span class="at-unread" aria-label="${a.nao_lidas}">${a.nao_lidas}</span>`:''}</span>
 </button>`).join('')}</div>`:`<div class="at-empty">${esc(t().vazio)}</div>`}`;
 $('#at-novo').onclick=irNovo;
 view.querySelector('.at-list')?.addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(b)irPara(b.dataset.id);});
}

function formNovo(){
 atual=null;status.hidden=true;view.hidden=false;
 view.innerHTML=`<div class="at-top"><button type="button" class="at-back" id="at-voltar">${esc(t().voltar)}</button><h1>${esc(t().novo)}</h1></div>
 <form class="at-form" id="at-form" novalidate>
  <label>${esc(t().tipo)}<select id="f-tipo" required><option value="">${esc(t().escolha)}</option>${TIPOS.map(k=>`<option value="${k}">${esc(t().tipos[k])}</option>`).join('')}</select></label>
  <label>${esc(t().assunto)}<input type="text" id="f-assunto" maxlength="120" required></label>
  <label>${esc(t().mensagem)}<textarea id="f-texto" maxlength="4000" required></textarea></label>
  <span class="at-count" id="f-count">0 / 4000</span>
  <label class="at-check"><input type="checkbox" id="f-urgente"> ${esc(t().urgente)}</label>
  <div id="f-sos" hidden>${sosHtml(false)}</div>
  <p class="at-error" id="f-erro" role="alert"></p>
  <button type="submit" class="at-btn full" id="f-enviar">${esc(t().enviar)}</button>
 </form>`;
 $('#at-voltar').onclick=()=>irPara(null);
 const urg=$('#f-urgente'),sos=$('#f-sos'),texto=$('#f-texto');
 urg.onchange=()=>{sos.hidden=!urg.checked;if(urg.checked)sos.scrollIntoView({block:'nearest',behavior:'smooth'});};
 texto.oninput=()=>{$('#f-count').textContent=texto.value.length+' / 4000';};
 $('#at-form').onsubmit=async e=>{
  e.preventDefault();
  const tipo=$('#f-tipo').value,assunto=$('#f-assunto').value.trim(),corpo=texto.value.trim();
  if(!tipo||!assunto||!corpo){$('#f-erro').textContent=t().faltando;return;}
  const b=$('#f-enviar');b.disabled=true;b.textContent=t().enviando;$('#f-erro').textContent='';
  const {data,error}=await db.rpc('fju_atendimento_abrir',{p_tipo:tipo,p_assunto:assunto,p_texto:corpo,p_urgente:urg.checked});
  if(error){b.disabled=false;b.textContent=t().enviar;$('#f-erro').textContent=/Ficha vinculada/i.test(error.message)?t().semFicha:t().erroEnviar;return;}
  const u=new URL(location.href);u.searchParams.delete('novo');u.searchParams.set('id',data);history.replaceState({},'',u);rota();
 };
}

async function abrirConversa(id){
 const rascunho=atual&&atual.id===id?($('#c-texto')?.value||''):'';
 const [{data:at,error:e1},{data:msgs,error:e2}]=await Promise.all([
  db.from('atendimentos').select('id,tipo,assunto,urgente,status,created_at').eq('id',id).maybeSingle(),
  db.from('atendimento_mensagens').select('id,autor_tipo,texto,created_at').eq('atendimento_id',id).order('created_at')
 ]);
 if(e1||e2){msg(esc(t().erro));return;}
 if(!at){msg(esc(t().naoEncontrado)+' <a href="./">'+esc(t().voltar)+'</a>');return;}
 atual=at;status.hidden=true;view.hidden=false;
 let ultimoDia='';
 const bolhas=(msgs||[]).map(m=>{
  const d=dia(m.created_at),sep=d!==ultimoDia?`<span class="at-day">${esc(d)}</span>`:'';ultimoDia=d;
  const eu=m.autor_tipo==='jovem';
  return sep+`<div class="at-msg ${eu?'eu':'fju'}">${eu?'':`<img src="${LOGO}" alt="FJU JAPAN">`}<div class="at-bubble">${eu?'':'<span class="at-who">FJU JAPAN</span>'}${esc(m.texto)}<span class="at-time">${esc(hora(m.created_at))}</span></div></div>`;
 }).join('');
 view.innerHTML=`<div class="at-top"><button type="button" class="at-back" id="at-voltar">${esc(t().voltar)}</button></div>
 ${at.urgente?sosHtml(true):''}
 <div class="at-conv-head"><h1>${esc(at.assunto)}</h1><span class="at-chip ${esc(at.status)}">${esc(t().status[at.status]||at.status)}</span><span class="at-chip" style="border-color:#ffffff33">${esc(t().tipos[at.tipo]||at.tipo)}</span>${at.urgente?`<span class="at-chip urgente">${esc(t().urg)}</span>`:''}</div>
 <div class="at-chat" id="at-chat">${bolhas}</div>
 ${at.status==='resolvido'?`<p class="at-note">${esc(t().resolvidoNota)}</p>`:''}
 <form class="at-compose" id="at-compose"><textarea id="c-texto" rows="1" maxlength="4000" placeholder="${esc(t().escrever)}" aria-label="${esc(t().mensagem)}"></textarea><button type="submit" class="at-btn" aria-label="${esc(t().enviar)}">➤</button></form>
 <p class="at-error" id="c-erro" role="alert"></p>`;
 $('#at-voltar').onclick=()=>irPara(null);
 const area=$('#c-texto');area.value=rascunho;
 area.oninput=()=>{area.style.height='auto';area.style.height=Math.min(area.scrollHeight,140)+'px';};
 $('#at-compose').onsubmit=async e=>{
  e.preventDefault();const texto=area.value.trim();if(!texto)return;
  const b=e.submitter||$('#at-compose button');b.disabled=true;
  const {error}=await db.from('atendimento_mensagens').insert({atendimento_id:id,autor_tipo:'jovem',texto});
  b.disabled=false;
  if(error){$('#c-erro').textContent=t().erroEnviar;return;}
  area.value='';await abrirConversa(id);
 };
 window.scrollTo({top:document.body.scrollHeight});
 if((msgs||[]).some(m=>m.autor_tipo==='nacional')){await db.rpc('fju_atendimento_marcar_lidas',{p_atendimento:id});document.dispatchEvent(new CustomEvent('fju-atendimento-lido'));}
}

function tempoReal(){
 if(canal||!user)return;
 // Só a linha do próprio atendimento chega aqui (filtro + RLS no servidor).
 canal=db.channel('fju-atendimento-jovem-'+user.id)
  .on('postgres_changes',{event:'UPDATE',schema:'public',table:'atendimentos',filter:'jovem_id=eq.'+user.id},p=>{
   const row=p.new||{};
   if(row.last_message_from!=='nacional')return;
   if(atual&&atual.id===row.id){void abrirConversa(row.id);return;}
   toast(t().nova,()=>irPara(row.id));
   if(!atual&&!new URLSearchParams(location.search).get('novo'))void mostrarLista();
  }).subscribe();
}

async function iniciar(){
 document.documentElement.lang=lang==='pt'?'pt-BR':lang;
 const sel=$('#language');if(sel){sel.value=lang;sel.onchange=()=>{lang=sel.value;try{localStorage.setItem('fju_lang',lang);}catch{}document.documentElement.lang=lang==='ja'?'ja':lang==='en'?'en':'pt-BR';rota();};}
 document.title=t().title+' | FJU Connect Japan';
 const {data:{session}}=await db.auth.getSession();
 if(!session){msg(t().login);return;}
 user=session.user;
 await rota();
 tempoReal();
}
window.addEventListener('popstate',()=>{if(user)rota();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&user&&!new URLSearchParams(location.search).get('novo'))rota();});
iniciar().catch(()=>msg(esc(t().erro)));
