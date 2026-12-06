// FJU CONNECT — aplica a identidade neon em qualquer página: escurece fundos claros,
// troca o azul-marinho antigo por cartões escuros e deixa os botões principais em degradê.
(function(){
 const root=document.documentElement;
 if(!root.classList.contains('fju-neon'))root.classList.add('fju-neon');
 const SKIP='[data-n-keep],[data-n-keep] *,[data-t-keep],img,picture,svg,svg *,video,canvas,iframe,input,select,textarea,option,progress,br,script,style,link,meta';
 const CLICK='button,a,[role=button],summary,label[for]';
 const rgb=c=>{const m=String(c).match(/[\d.]+/g);if(!m||m.length<3)return null;return {r:+m[0],g:+m[1],b:+m[2],a:m.length>3?+m[3]:1};};
 const lum=c=>(0.299*c.r+0.587*c.g+0.114*c.b)/255;
 const isLight=c=>lum(c)>0.62;
 const isNavy=c=>lum(c)<0.42&&c.b>c.r+12&&c.b>=c.g; // azul-marinho/azul escuro antigo
 const isRed=c=>c.r>170&&c.g<95&&c.b<115;
 const isBlue=c=>c.b>140&&c.r<90&&lum(c)<0.6;
 const NEON=c=>(c.r>110&&c.b>200&&c.g<120)||(c.g>180&&c.b>200&&c.r<80); // já é roxo/azul neon
 function bgColors(s){
  const out=[];const bg=rgb(s.backgroundColor);if(bg&&bg.a>0.5)out.push(bg);
  const im=s.backgroundImage||'';
  if(im.includes('url('))return null; // foto: não mexe
  if(im.includes('gradient'))(im.match(/rgba?\([^)]*\)/g)||[]).map(rgb).filter(c=>c&&c.a>0.5).forEach(c=>out.push(c));
  return out;
 }
 function big(e){const r=e.getBoundingClientRect();return r.width>=innerWidth*0.92&&r.height>=260;}
 function fixEl(e){
  if(e.matches(SKIP))return;
  const s=getComputedStyle(e);
  const cs=bgColors(s);
  const clickable=e.matches(CLICK);
  const done=[...e.classList].some(c=>/^n-(dk|sec|nv|bar|btn|dkb)$/.test(c));
  if(!done&&cs&&cs.length&&!cs.some(NEON)){
   const pos=s.position;
   if(cs.every(isLight)){
    e.classList.add(clickable?'n-dkb':(big(e)||/^(SECTION|MAIN|BODY|FOOTER)$/.test(e.tagName)?'n-sec':'n-dk'));
   }else if(cs.every(isNavy)){
    if((pos==='fixed'||pos==='sticky')&&e.getBoundingClientRect().top<120)e.classList.add('n-bar');
    else if(clickable)e.classList.add('n-dkb');
    else e.classList.add(big(e)&&/^(SECTION|MAIN|FOOTER|HEADER|DIV)$/.test(e.tagName)?'n-sec':'n-nv');
   }else if(clickable&&cs.some(c=>isRed(c)||isBlue(c))&&e.textContent.trim().length>2){
    e.classList.add('n-btn');
   }
  }
  const bt=rgb(s.borderTopColor);
  if(bt&&parseFloat(s.borderTopWidth)>0&&(isLight(bt)||isNavy(bt))&&!isRed(bt))e.classList.add('n-ln');
  const fg=rgb(s.color);
  if(fg&&!e.classList.contains('n-btn')){
   const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
   if(own){
    if(lum(fg)<0.42&&!isRed(fg)&&!isBlue(fg))e.classList.add(fg.b>fg.r+20&&lum(fg)>0.3?'n-mut':'n-fg');
    else if(isBlue(fg))e.classList.add('n-acc');
    else if(lum(fg)<0.62&&fg.b>fg.r+12&&!isRed(fg))e.classList.add('n-mut');
   }
  }
 }
 function run(el){if(!(el instanceof Element))return;fixEl(el);el.querySelectorAll('*').forEach(fixEl);}
 let pend=new Set(),t=0;
 const flush=()=>{t=0;const list=[...pend];pend.clear();for(const n of list)if(n.isConnected)run(n);};
 const mo=new MutationObserver(ms=>{for(const m of ms){if(m.type==='childList')m.addedNodes.forEach(n=>n.nodeType===1&&pend.add(n));else if(m.target.nodeType===1&&!String(m.oldValue||'').includes('n-'))pend.add(m.target);}if(!t)t=setTimeout(flush,120);});
 const start=()=>{run(document.body);mo.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['style','hidden']});};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
 addEventListener('load',()=>setTimeout(()=>run(document.body),300));
})();
