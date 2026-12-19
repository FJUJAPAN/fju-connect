import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../assets/fju-home-redesign.css',import.meta.url),'utf8');

test('identidade da home é carregada depois do tema neon (senão é sobreposta)',()=>{
  const neon=html.indexOf('fju-tema-neon.css');
  const home=html.indexOf('/assets/fju-home-redesign.css');
  assert.ok(neon>0&&home>0,'os dois links precisam existir');
  assert.ok(home>neon,'fju-home-redesign.css tem que vir depois de fju-tema-neon.css');
});

test('index.html não tem "\\n" escrito como texto',()=>{
  assert.ok(!html.includes('>\\n<'),'há um \\n literal no HTML (aparece na tela)');
});

test('regras da identidade usam html.fju-neon body para vencer o tema neon',()=>{
  const rules=css.replace(/\/\*[\s\S]*?\*\//g,'').match(/[^{}@]+\{[^{}]*background[^{}]*\}/g)||[];
  for(const r of rules){
    const sel=r.split('{')[0].trim();
    if(sel.startsWith(':root'))continue;
    assert.match(sel,/html\.fju-neon/,`seletor fraco demais: ${sel}`);
  }
});
