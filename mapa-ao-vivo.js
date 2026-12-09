// Mapa ao vivo público da FJU — check-ins dos últimos 7 dias por polo.
// Mostra só números agregados (sem nomes de jovens).
// O mapa pode ser arrastado e ampliado com os dedos (pinça), roda do mouse ou botões.
import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';
import {MAPA} from './mapa-japao.js?v=20261209-1';

const sec = document.getElementById('fju-mapa-vivo');
const NS = 'http://www.w3.org/2000/svg';

const TXT = {
  pt: {kick:'FJU CONNECT · AO VIVO', t1:'O JAPÃO', t2:'ACENDENDO.', desc:'Cada luz é um polo da FJU. Quanto mais check-ins na semana, mais forte ela brilha.',
       ck:'Check-ins · 7 dias', jv:'Jovens presentes', pl:'Polos acesos', hint:'Arraste o mapa e use dois dedos para ampliar. Toque em um polo para ver.',
       det:(p)=>`${p.semana} check-ins · ${p.pessoas} jovens nesta semana`, upd:'Atualizado às', cta:'FAZER MEU CHECK-IN',
       zin:'Ampliar', zout:'Reduzir', zreset:'Ver tudo'},
  ja: {kick:'FJU CONNECT · ライブ', t1:'日本が', t2:'光っている。', desc:'光の一つひとつがFJUの拠点です。今週のチェックインが多いほど、強く光ります。',
       ck:'チェックイン・7日間', jv:'参加した若者', pl:'光っている拠点', hint:'ドラッグで移動、2本指で拡大できます。拠点をタップすると詳細を表示します。',
       det:(p)=>`今週 ${p.semana} 回チェックイン · ${p.pessoas} 人`, upd:'更新', cta:'チェックインする',
       zin:'拡大', zout:'縮小', zreset:'全体を表示'},
  en: {kick:'FJU CONNECT · LIVE', t1:'JAPAN IS', t2:'LIGHTING UP.', desc:'Every light is an FJU polo. The more check-ins this week, the brighter it shines.',
       ck:'Check-ins · 7 days', jv:'Youth present', pl:'Polos lit', hint:'Drag the map and pinch with two fingers to zoom. Tap a polo for details.',
       det:(p)=>`${p.semana} check-ins · ${p.pessoas} youth this week`, upd:'Updated at', cta:'CHECK IN NOW',
       zin:'Zoom in', zout:'Zoom out', zreset:'Show all'}
};
const lang = () => { const l=(document.documentElement.lang||'pt').slice(0,2).toLowerCase(); return TXT[l]?l:'pt'; };
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const xy = p => [(p.lng-MAPA.lon0)*MAPA.k*MAPA.s, (MAPA.lat1-p.lat)*MAPA.s];

let dados = null, selecionado = null;
let svg, base = null, vb = null, pontos = [], rotulos = [];
let arrastou = false;

async function iniciar(){
  try{
    const sb = globalThis.fjuSupabaseClient ??= createClient('https://hmacroktklgwkofxsygv.supabase.co','sb_publishable_mdkfafhpqtthwzU8Hf7u9A_rErx3MFJ');
    const {data, error} = await sb.rpc('fju_mapa_publico');
    if (error || !data || !(data.polos||[]).length) return; // sem dados: a seção fica escondida
    dados = data;
    sec.hidden = false;
    svg = sec.querySelector('svg');
    desenhar();
    gestos();
    chuva();
    render();
    new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    new ResizeObserver(()=>{ ajustarBase(false); aplicar(); }).observe(svg);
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
  for (const [k,a] of [['zin','in'],['zout','out'],['zreset','reset']]){
    const b = sec.querySelector(`[data-zoom="${a}"]`); if (b){ b.setAttribute('aria-label',T[k]); b.title=T[k]; }
  }
  mostrarDetalhe();
}

function mostrarDetalhe(){
  const T = TXT[lang()], el = sec.querySelector('[data-m="det"]');
  el.innerHTML = selecionado ? `<b>${esc(selecionado.nome)}</b> · ${esc(T.det(selecionado))}` : esc(T.hint);
  for (const pt of pontos) pt.g.classList.toggle('on', pt.p===selecionado);
  if (base) aplicar();
}

// ---------- desenho (uma vez) ----------
function desenhar(){
  const polos = dados.polos.filter(p=>p.lat!=null);
  const max = Math.max(4,...polos.map(p=>p.semana));
  const W = MAPA.w, H = MAPA.h;
  const ativos = polos.filter(p=>p.semana>0);
  const hub = polos.find(p=>/hamamatsu/i.test(p.nome)) || [...polos].sort((a,b)=>b.semana-a.semana)[0];
  const [hx,hy] = xy(hub);
  let arcos = '';
  for (const p of ativos){
    if (p===hub) continue;
    const [x,y] = xy(p), d = Math.hypot(x-hx,y-hy);
    const cx = (x+hx)/2, cy = (y+hy)/2 - d*0.32;
    const dur = (2.5+Math.random()*2).toFixed(2);
    arcos += `<path d="M${hx},${hy} Q${cx},${cy} ${x},${y}" class="mv-arc" vector-effect="non-scaling-stroke"/>
      <path d="M${hx},${hy} Q${cx},${cy} ${x},${y}" class="mv-arc-run" pathLength="100" vector-effect="non-scaling-stroke" style="animation-duration:${dur}s"/>`;
  }
  svg.innerHTML = `<defs>
    <pattern id="mvDots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="#22ff88" opacity=".22"/></pattern>
    <pattern id="mvGrid" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="#22ff88" stroke-opacity=".05"/></pattern>
    <filter id="mvBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="mvGlow" x="-300%" y="-300%" width="700%" height="700%"><feGaussianBlur stdDeviation="3"/></filter>
    <radialGradient id="mvLight"><stop offset="0" stop-color="#f2fff6"/><stop offset=".45" stop-color="#7dffb5"/><stop offset="1" stop-color="#00d76a"/></radialGradient>
    <clipPath id="mvClip"><path d="${MAPA.d}"/></clipPath>
  </defs>
  
  <path d="${MAPA.d}" fill="none" stroke="#00ff7f" stroke-width="5" opacity=".35" filter="url(#mvBlur)"/>
  <path d="${MAPA.d}" fill="#021a0e" fill-opacity=".88"/>
  <rect x="-200" y="-200" width="${W+400}" height="${H+400}" fill="url(#mvDots)" clip-path="url(#mvClip)"/>
  <path d="${MAPA.d}" fill="none" stroke="#3dff9a" stroke-width="1.1" stroke-opacity=".9" vector-effect="non-scaling-stroke"/>
  <g>${arcos}</g>`;
  const camada = document.createElementNS(NS,'g');
  svg.appendChild(camada);
  const rotCamada = document.createElementNS(NS,'g');
  svg.appendChild(rotCamada);

  pontos = []; rotulos = [];
  // polos menos ativos primeiro, para os mais ativos ficarem por cima
  for (const p of [...polos].sort((a,b)=>a.semana-b.semana)){
    const [x,y] = xy(p);
    const ativo = p.semana>0, f = Math.sqrt(p.semana/max);
    const r = ativo ? 4+f*6 : 3;   // em pixels de tela
    const g = document.createElementNS(NS,'g');
    g.setAttribute('class','mv-pt'); g.setAttribute('tabindex','0'); g.setAttribute('role','button');
    g.setAttribute('aria-label',`${p.nome}: ${p.semana} check-ins`);
    g.innerHTML = (ativo ? `
      <circle r="${r*2.6}" fill="#00ff7f" filter="url(#mvGlow)" opacity=".55"><animate attributeName="opacity" values=".35;.7;.35" dur="${(2.4+Math.random()).toFixed(2)}s" repeatCount="indefinite"/></circle>
      <circle r="${r}" fill="url(#mvLight)"/><circle r="${r*.4}" fill="#fff"/>` :
      `<circle r="${r}" fill="none" stroke="#3dff9a" stroke-width="1.5" opacity=".8"/>`) +
      `<circle class="mv-ring" r="${r+5}" fill="none" stroke="#fff" stroke-width="1.5"/><circle r="16" fill="transparent"/>`;
    const sel = ()=>{ selecionado = selecionado===p ? null : p; mostrarDetalhe(); };
    g.addEventListener('click',()=>{ if (!arrastou) sel(); });
    g.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){e.preventDefault();sel();} });
    camada.appendChild(g);
    pontos.push({p,x,y,g});

    const t = document.createElementNS(NS,'text');
    t.setAttribute('class', ativo ? 'mv-lbl' : 'mv-lbl off');
    t.textContent = p.nome.toUpperCase();
    rotCamada.appendChild(t);
    rotulos.push({p,x,y,r,t,prio:p.semana});
  }
  ajustarBase(true);
  aplicar();
}

// Enquadramento inicial: todos os polos, bem ampliado.
function ajustarBase(reset){
  const pts = dados.polos.filter(p=>p.lat!=null).map(xy);
  let x0=Math.min(...pts.map(p=>p[0])), x1=Math.max(...pts.map(p=>p[0]));
  let y0=Math.min(...pts.map(p=>p[1])), y1=Math.max(...pts.map(p=>p[1]));
  const pad = 45; x0-=pad; x1+=pad*2.2; y0-=pad; y1+=pad;
  const asp = (svg.clientWidth||800)/(svg.clientHeight||600);
  let w=x1-x0, h=y1-y0;
  if (w/h < asp){ const nw=h*asp; x0-=(nw-w)/2; w=nw; } else { const nh=w/asp; y0-=(nh-h)/2; h=nh; }
  const nova = {x:x0,y:y0,w,h};
  if (reset || !vb || !base) vb = {...nova};
  else { // mantém o centro e o zoom ao girar/redimensionar a tela
    const z = vb.w/base.w, cx=vb.x+vb.w/2, cy=vb.y+vb.h/2;
    vb = {w:nova.w*z, h:nova.h*z}; vb.x=cx-vb.w/2; vb.y=cy-vb.h/2;
  }
  base = nova;
}

// Aplica o zoom atual: pontos e textos mantêm o mesmo tamanho na tela.
function aplicar(){
  limitar();
  svg.setAttribute('viewBox',`${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  const k = vb.w/(svg.clientWidth||800);       // unidades do mapa por pixel
  for (const pt of pontos) pt.g.setAttribute('transform',`translate(${pt.x},${pt.y}) scale(${k})`);
  // rótulos: todos os polos; só some o que ficaria por cima de outro (aparece ao ampliar)
  const fs = 12*k, ocup = [];
  const bate = (a,b)=>a.x<b.x+b.w && b.x<a.x+a.w && a.y<b.y+b.h && b.y<a.y+a.h;
  for (const pt of pontos) ocup.push({x:pt.x-5*k,y:pt.y-5*k,w:10*k,h:10*k});
  const ord = [...rotulos].sort((a,b)=>(b.p===selecionado)-(a.p===selecionado) || b.prio-a.prio);
  for (const l of ord){
    const w = l.p.nome.length*fs*0.66 + 3*k, h = fs*1.15, gap=(l.r+3)*k;
    const opcoes = [[l.x+gap,l.y-gap*.4,'start'],[l.x-gap,l.y-gap*.4,'end'],[l.x+gap,l.y+gap+h*.6,'start'],[l.x-gap,l.y+gap+h*.6,'end'],[l.x,l.y-gap-2*k,'middle'],[l.x,l.y+gap+h,'middle']];
    let ok = null;
    for (const [tx,ty,anc] of opcoes){
      const bx = anc==='end'?tx-w:anc==='middle'?tx-w/2:tx;
      const c = {x:bx, y:ty-h*.85, w, h};
      if (!ocup.some(o=>bate(o,c))){ ok=[tx,ty,anc,c]; break; }
    }
    if (ok){
      ocup.push(ok[3]);
      l.t.setAttribute('x',ok[0]); l.t.setAttribute('y',ok[1]); l.t.setAttribute('text-anchor',ok[2]);
      l.t.setAttribute('font-size',fs); l.t.style.strokeWidth = 3.5*k; l.t.style.display='';
    } else l.t.style.display='none';
  }
}

function limitar(){
  const minW = base.w/7, maxW = base.w*1.8;
  if (vb.w < minW) escalar(vb.x+vb.w/2, vb.y+vb.h/2, minW/vb.w);
  if (vb.w > maxW) escalar(vb.x+vb.w/2, vb.y+vb.h/2, maxW/vb.w);
  // não deixa o mapa sair totalmente da tela
  const mx0=-100, mx1=MAPA.w+100, my0=-100, my1=MAPA.h+100;
  if (vb.x+vb.w < mx0+vb.w*.3) vb.x = mx0-vb.w*.7;
  if (vb.x > mx1-vb.w*.3) vb.x = mx1-vb.w*.3;
  if (vb.y+vb.h < my0+vb.h*.3) vb.y = my0-vb.h*.7;
  if (vb.y > my1-vb.h*.3) vb.y = my1-vb.h*.3;
}

// s > 1 afasta, s < 1 aproxima, mantendo o ponto (mx,my) parado
function escalar(mx,my,s){ vb.x = mx-(mx-vb.x)*s; vb.y = my-(my-vb.y)*s; vb.w*=s; vb.h*=s; }
function zoomEm(mx,my,s){ escalar(mx,my,s); aplicar(); }

function paraMapa(cx,cy){
  const r = svg.getBoundingClientRect();
  return [vb.x+(cx-r.left)/r.width*vb.w, vb.y+(cy-r.top)/r.height*vb.h];
}

// ---------- gestos ----------
function gestos(){
  const toques = new Map();
  let ini = null, raf = 0;
  const agendar = ()=>{ if(!raf) raf=requestAnimationFrame(()=>{raf=0;aplicar();}); };

  svg.addEventListener('pointerdown',e=>{
    toques.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if (toques.size===1){ arrastou=false; ini={x:e.clientX,y:e.clientY}; }
  });
  window.addEventListener('pointermove',e=>{
    if (!toques.has(e.pointerId)) return;
    const ant = toques.get(e.pointerId), atual={x:e.clientX,y:e.clientY};
    const r = svg.getBoundingClientRect();
    if (toques.size===1){
      if (ini && Math.hypot(atual.x-ini.x,atual.y-ini.y)>6) arrastou=true;
      if (arrastou){
        vb.x -= (atual.x-ant.x)/r.width*vb.w;
        vb.y -= (atual.y-ant.y)/r.height*vb.h;
        agendar();
      }
    } else if (toques.size===2){
      arrastou = true;
      const [idA,idB] = [...toques.keys()], outro = toques.get(idA===e.pointerId?idB:idA);
      const d0 = Math.hypot(ant.x-outro.x, ant.y-outro.y), d1 = Math.hypot(atual.x-outro.x, atual.y-outro.y);
      const m0 = {x:(ant.x+outro.x)/2, y:(ant.y+outro.y)/2}, m1 = {x:(atual.x+outro.x)/2, y:(atual.y+outro.y)/2};
      vb.x -= (m1.x-m0.x)/r.width*vb.w; vb.y -= (m1.y-m0.y)/r.height*vb.h;   // acompanha o meio dos dedos
      if (d0>0 && d1>0){ const [mx,my]=paraMapa(m1.x,m1.y); escalar(mx,my,d0/d1); }
      agendar();
    }
    toques.set(e.pointerId,atual);
  },{passive:true});
  const fim = e=>{ toques.delete(e.pointerId); if (!toques.size) setTimeout(()=>{arrastou=false;},0); };
  window.addEventListener('pointerup',fim); window.addEventListener('pointercancel',fim);

  // roda do mouse (computador)
  svg.addEventListener('wheel',e=>{
    e.preventDefault();
    const [mx,my]=paraMapa(e.clientX,e.clientY);
    zoomEm(mx,my,Math.exp(e.deltaY*0.0015));
  },{passive:false});
  // duplo toque/clique amplia
  svg.addEventListener('dblclick',e=>{ const [mx,my]=paraMapa(e.clientX,e.clientY); zoomEm(mx,my,.5); });

  sec.querySelectorAll('[data-zoom]').forEach(b=>b.addEventListener('click',()=>{
    const a=b.dataset.zoom, cx=vb.x+vb.w/2, cy=vb.y+vb.h/2;
    if (a==='in') zoomEm(cx,cy,.6); else if (a==='out') zoomEm(cx,cy,1/.6);
    else { vb={...base}; aplicar(); }
  }));
}

// ---------- chuva digital (fundo estilo Matrix) ----------
function chuva(){
  const cv = sec.querySelector('.mv-rain'); if (!cv) return;
  const ctx = cv.getContext('2d'), chars = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン0123456789FJU';
  const fs = 14; let cols = [], w = 0, h = 0, vivo = true, ult = 0;
  const dpr = Math.min(2, window.devicePixelRatio||1);
  const medir = ()=>{ w = cv.clientWidth; h = cv.clientHeight; cv.width=w*dpr; cv.height=h*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
    cols = Array.from({length:Math.ceil(w/fs)},()=>Math.random()*-h/fs); };
  medir(); new ResizeObserver(medir).observe(cv);
  const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
  new IntersectionObserver(([e])=>{ vivo = e.isIntersecting; if (vivo) requestAnimationFrame(passo); }).observe(cv);
  function passo(t){
    if (!vivo) return;
    if (t-ult > 55){
      ult = t;
      ctx.fillStyle = 'rgba(0,6,3,.16)'; ctx.fillRect(0,0,w,h);
      ctx.font = `${fs}px ui-monospace,Menlo,monospace`;
      cols.forEach((y,i)=>{
        const c = chars[Math.random()*chars.length|0];
        ctx.fillStyle = Math.random()<.04 ? '#d9ffe8' : '#00c060';
        ctx.fillText(c, i*fs, y*fs);
        cols[i] = (y*fs > h && Math.random() > .975) ? 0 : y+1;
      });
    }
    if (!parado) requestAnimationFrame(passo);
  }
  requestAnimationFrame(passo);
}

if (sec) iniciar();
