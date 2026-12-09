// Mapa ao vivo público da FJU — check-ins dos últimos 7 dias por polo.
// Mostra só números agregados (sem nomes de jovens).
import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';
import {MAPA} from './mapa-japao.js?v=20261209-1';

const sec = document.getElementById('fju-mapa-vivo');

const TXT = {
  pt: {kick:'FJU CONNECT · AO VIVO', t1:'O JAPÃO', t2:'ACENDENDO.', desc:'Cada luz é um polo da FJU. Quanto mais check-ins na semana, mais forte ela brilha.',
       ck:'Check-ins · 7 dias', jv:'Jovens presentes', pl:'Polos acesos', hint:'Toque em um polo para ver.', det:(p)=>`${p.semana} check-ins · ${p.pessoas} jovens nesta semana`,
       upd:'Atualizado às', cta:'FAZER MEU CHECK-IN'},
  ja: {kick:'FJU CONNECT · ライブ', t1:'日本が', t2:'光っている。', desc:'光の一つひとつがFJUの拠点です。今週のチェックインが多いほど、強く光ります。',
       ck:'チェックイン・7日間', jv:'参加した若者', pl:'光っている拠点', hint:'拠点をタップして詳細を表示', det:(p)=>`今週 ${p.semana} 回チェックイン · ${p.pessoas} 人`,
       upd:'更新', cta:'チェックインする'},
  en: {kick:'FJU CONNECT · LIVE', t1:'JAPAN IS', t2:'LIGHTING UP.', desc:'Every light is an FJU polo. The more check-ins this week, the brighter it shines.',
       ck:'Check-ins · 7 days', jv:'Youth present', pl:'Polos lit', hint:'Tap a polo to see details.', det:(p)=>`${p.semana} check-ins · ${p.pessoas} youth this week`,
       upd:'Updated at', cta:'CHECK IN NOW'}
};
const lang = () => { const l=(document.documentElement.lang||'pt').slice(0,2).toLowerCase(); return TXT[l]?l:'pt'; };
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let dados = null, selecionado = null;

async function iniciar(){
  try{
    const sb = globalThis.fjuSupabaseClient ??= createClient('https://hmacroktklgwkofxsygv.supabase.co','sb_publishable_mdkfafhpqtthwzU8Hf7u9A_rErx3MFJ');
    const {data, error} = await sb.rpc('fju_mapa_publico');
    if (error || !data || !(data.polos||[]).length) return; // sem dados: a seção fica escondida
    dados = data;
    sec.hidden = false;
    render();
    new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  }catch(e){ /* mantém escondido */ }
}

function render(){
  const T = TXT[lang()], polos = dados.polos, acesos = polos.filter(p=>p.semana>0).length;
  sec.querySelector('[data-m="kick"]').textContent = T.kick;
  sec.querySelector('[data-m="title"]').innerHTML = `${esc(T.t1)} <span>${esc(T.t2)}</span>`;
  sec.querySelector('[data-m="desc"]').textContent = T.desc;
  sec.querySelector('[data-m="kpis"]').innerHTML =
    [[dados.checkins,T.ck],[dados.pessoas,T.jv],[`${acesos}/${polos.length}`,T.pl]]
    .map(([n,l])=>`<div class="mv-kpi"><strong>${esc(n)}</strong><small>${esc(l)}</small></div>`).join('');
  sec.querySelector('[data-m="cta"]').textContent = T.cta;
  const hora = new Date(dados.gerado_em).toLocaleTimeString(lang()==='ja'?'ja-JP':lang()==='en'?'en-US':'pt-BR',{hour:'2-digit',minute:'2-digit'});
  sec.querySelector('[data-m="upd"]').textContent = `${T.upd} ${hora}`;
  desenhar();
  mostrarDetalhe();
}

function mostrarDetalhe(){
  const T = TXT[lang()], el = sec.querySelector('[data-m="det"]');
  el.innerHTML = selecionado ? `<b>${esc(selecionado.nome)}</b> · ${esc(T.det(selecionado))}` : esc(T.hint);
}

function desenhar(){
  const svg = sec.querySelector('svg'), NS='http://www.w3.org/2000/svg';
  const polos = dados.polos.filter(p=>p.lat!=null);
  const max = Math.max(4,...polos.map(p=>p.semana));
  svg.setAttribute('viewBox',`-120 0 ${MAPA.w+120} ${MAPA.h}`);
  svg.innerHTML = `<defs>
    <filter id="mvGlow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="6"/></filter>
    <linearGradient id="mvLand" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e1a3a"/><stop offset="1" stop-color="#171d36"/></linearGradient>
  </defs>
  <path d="${MAPA.d}" fill="url(#mvLand)" stroke="#4b4880" stroke-width="1.2"/>`;
  for (const p of polos){
    const x=(p.lng-MAPA.lon0)*MAPA.k*MAPA.s, y=(MAPA.lat1-p.lat)*MAPA.s;
    const ativo = p.semana>0, f = Math.sqrt(p.semana/max);
    const r = ativo ? 5+f*9 : 3.5;
    const g = document.createElementNS(NS,'g');
    g.setAttribute('class','mv-pt'); g.setAttribute('tabindex','0'); g.setAttribute('role','button');
    g.setAttribute('aria-label',`${p.nome}: ${p.semana} check-ins`);
    g.innerHTML = (ativo ? `
      <circle cx="${x}" cy="${y}" r="${r*1.8}" fill="#7dd3fc" filter="url(#mvGlow)" opacity=".35"/>
      <circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#bae6fd" stroke-width="1.2" opacity="0"><animate attributeName="r" values="${r};${r*2.2}" dur="3s" repeatCount="indefinite"/><animate attributeName="opacity" values=".5;0" dur="3s" repeatCount="indefinite"/></circle>
      <circle cx="${x}" cy="${y}" r="${r}" fill="#e0f2fe" fill-opacity=".92" stroke="#0b0a1c" stroke-width="1.5"/>` :
      `<circle cx="${x}" cy="${y}" r="${r}" fill="#6b6a99" stroke="#0b0a1c" stroke-width="1.2"/>`) +
      `<circle cx="${x}" cy="${y}" r="${Math.max(r,22)}" fill="transparent"/>`;
    const sel = ()=>{ selecionado=p; mostrarDetalhe(); };
    g.addEventListener('click',sel);
    g.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){e.preventDefault();sel();} });
    svg.appendChild(g);
  }
  for (const p of [...polos].filter(p=>p.semana>0).sort((a,b)=>b.semana-a.semana).slice(0,7)){
    const x=(p.lng-MAPA.lon0)*MAPA.k*MAPA.s, y=(MAPA.lat1-p.lat)*MAPA.s;
    const t=document.createElementNS(NS,'text');
    t.setAttribute('x',x+16); t.setAttribute('y',y-14); t.textContent=p.nome;
    svg.appendChild(t);
  }
}

if (sec) iniciar();
