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
  const xy = p => [(p.lng-MAPA.lon0)*MAPA.k*MAPA.s, (MAPA.lat1-p.lat)*MAPA.s];
  const W = MAPA.w, H = MAPA.h;
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  // centro da rede: Hamamatsu (se existir) ou o polo com mais check-ins
  const ativos = polos.filter(p=>p.semana>0);
  const hub = polos.find(p=>/hamamatsu/i.test(p.nome)) || [...polos].sort((a,b)=>b.semana-a.semana)[0];
  const [hx,hy] = xy(hub);
  let arcos = '';
  for (const p of ativos){
    if (p===hub) continue;
    const [x,y] = xy(p), d = Math.hypot(x-hx,y-hy);
    const cx = (x+hx)/2, cy = (y+hy)/2 - d*0.32;
    const dur = (2.5+Math.random()*2).toFixed(2);
    arcos += `<path d="M${hx},${hy} Q${cx},${cy} ${x},${y}" class="mv-arc"/>
      <path d="M${hx},${hy} Q${cx},${cy} ${x},${y}" class="mv-arc-run" style="animation-duration:${dur}s"/>`;
  }
  svg.innerHTML = `<defs>
    <pattern id="mvDots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="#7cc4ff" opacity=".28"/></pattern>
    <pattern id="mvGrid" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="#7cc4ff" stroke-opacity=".06"/></pattern>
    <filter id="mvBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="mvGlow" x="-300%" y="-300%" width="700%" height="700%"><feGaussianBlur stdDeviation="9"/></filter>
    <radialGradient id="mvLight"><stop offset="0" stop-color="#fffbea"/><stop offset=".45" stop-color="#ffe08a"/><stop offset="1" stop-color="#f5b942"/></radialGradient>
    <clipPath id="mvClip"><path d="${MAPA.d}"/></clipPath>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#mvGrid)"/>
  <path d="${MAPA.d}" fill="none" stroke="#5fb4ff" stroke-width="5" opacity=".45" filter="url(#mvBlur)"/>
  <path d="${MAPA.d}" fill="#0e2034"/>
  <rect width="${W}" height="${H}" fill="url(#mvDots)" clip-path="url(#mvClip)"/>
  <path d="${MAPA.d}" fill="none" stroke="#9fd3ff" stroke-width="1.1" stroke-opacity=".85"/>
  <g>${arcos}</g>
  <g fill="none" stroke="#9fd3ff" stroke-opacity=".55" stroke-width="2">
    <path d="M18 48V18H48"/><path d="M${W-48} 18H${W-18}V48"/><path d="M18 ${H-48}V${H-18}H48"/><path d="M${W-48} ${H-18}H${W-18}V${H-48}"/>
  </g>
  <text x="34" y="44" class="mv-hud">FJU NETWORK · JAPAN</text>
  <text x="${W-34}" y="${H-30}" class="mv-hud" text-anchor="end">${ativos.length}/${polos.length} ONLINE · 7D</text>`;
  for (const p of polos){
    const [x,y] = xy(p);
    const ativo = p.semana>0, f = Math.sqrt(p.semana/max);
    const r = ativo ? 4+f*7 : 2.6;
    const g = document.createElementNS(NS,'g');
    g.setAttribute('class','mv-pt'); g.setAttribute('tabindex','0'); g.setAttribute('role','button');
    g.setAttribute('aria-label',`${p.nome}: ${p.semana} check-ins`);
    g.innerHTML = (ativo ? `
      <circle cx="${x}" cy="${y}" r="${r*3}" fill="#ffc857" filter="url(#mvGlow)" opacity=".55"><animate attributeName="opacity" values=".35;.65;.35" dur="${(2.4+Math.random()).toFixed(2)}s" repeatCount="indefinite"/></circle>
      <circle cx="${x}" cy="${y}" r="${r}" fill="url(#mvLight)"/>
      <circle cx="${x}" cy="${y}" r="${r*.4}" fill="#fff"/>` :
      `<circle cx="${x}" cy="${y}" r="${r}" fill="#9fd3ff" opacity=".6"/>`) +
      `<circle cx="${x}" cy="${y}" r="22" fill="transparent"/>`;
    const sel = ()=>{ selecionado=p; mostrarDetalhe(); };
    g.addEventListener('click',sel);
    g.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){e.preventDefault();sel();} });
    svg.appendChild(g);
  }
  for (const p of [...ativos].sort((a,b)=>b.semana-a.semana).slice(0,7)){
    const [x,y] = xy(p);
    const t=document.createElementNS(NS,'text');
    t.setAttribute('x',x+12); t.setAttribute('y',y-10); t.setAttribute('class','mv-lbl'); t.textContent=p.nome.toUpperCase();
    svg.appendChild(t);
  }
}

if (sec) iniciar();
