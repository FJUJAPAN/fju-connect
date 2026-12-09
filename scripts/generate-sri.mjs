#!/usr/bin/env node
// FJU JAPAN — gera hashes SRI (sha384) para scripts e CSS carregados de CDN.
//
//   node scripts/generate-sri.mjs           → adiciona/atualiza integrity + crossorigin="anonymous"
//   node scripts/generate-sri.mjs --check   → só confere (sai com erro se algo faltar ou estiver errado)
//
// O que ele cobre:
//   <script src="https://...">               → integrity + crossorigin="anonymous"
//   <link rel="stylesheet" href="https://..."> → idem (exceto Google Fonts, cujo CSS muda por navegador)
//
// O que SRI não cobre (o script avisa):
//   import ... from 'https://...'  e  import('https://...')
//   Para módulos ES, a solução é hospedar o arquivo no próprio site (pasta /vendor),
//   como já é feito com o Supabase (vendor/supabase-js-2.120.0.esm.js).

import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHECK = process.argv.includes('--check');
const SKIP_DIRS = new Set(['.git', 'node_modules', 'supabase', 'tests', 'docs', 'painel-interno', '.github', 'vendor', 'scripts']);
const NO_SRI_HOSTS = ['fonts.googleapis.com']; // CSS gerado dinamicamente por navegador

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (['.html', '.js', '.mjs'].includes(extname(name))) out.push(p);
  }
  return out;
}

const cache = new Map();
async function sri(url) {
  if (cache.has(url)) return cache.get(url);
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const value = 'sha384-' + createHash('sha384').update(buf).digest('base64');
  cache.set(url, value);
  return value;
}

const TAG_RE = /<(script|link)\b[^>]*>/gi;
const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(["'])(.*?)\\1`, 'i'));
  return m ? m[2] : null;
};
function setAttr(tag, name, value) {
  const re = new RegExp(`\\s${name}\\s*=\\s*(["']).*?\\1`, 'i');
  if (re.test(tag)) return tag.replace(re, ` ${name}="${value}"`);
  return tag.replace(/\s*(\/?)>$/, ` ${name}="${value}"$1>`);
}

let problems = 0;
let changedFiles = 0;
let tagsFound = 0;
const esmWarnings = [];

for (const file of walk(ROOT)) {
  const rel = relative(ROOT, file);
  const src = readFileSync(file, 'utf8');

  for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*)(['"])(https:\/\/[^'"]+)\1/g)) {
    esmWarnings.push(`${rel}: ${m[2]}`);
  }
  if (extname(file) !== '.html') continue;

  const replacements = [];
  for (const m of src.matchAll(TAG_RE)) {
    const tag = m[0];
    const kind = m[1].toLowerCase();
    const url = kind === 'script' ? attr(tag, 'src') : attr(tag, 'href');
    if (!url || !/^https:\/\//i.test(url)) continue;
    if (kind === 'link' && !/stylesheet/i.test(attr(tag, 'rel') || '')) continue;
    if (NO_SRI_HOSTS.some((h) => url.includes(h))) continue;
    tagsFound++;

    let hash;
    try {
      hash = await sri(url);
    } catch (e) {
      console.error(`✖ ${rel}: não consegui baixar ${url} (${e.message})`);
      problems++;
      continue;
    }
    const current = attr(tag, 'integrity');
    const cross = attr(tag, 'crossorigin');
    if (current === hash && cross === 'anonymous') continue;

    if (CHECK) {
      console.error(`✖ ${rel}: ${url} ${current ? 'integrity desatualizado' : 'sem integrity'}`);
      problems++;
    } else {
      let next = setAttr(tag, 'integrity', hash);
      next = setAttr(next, 'crossorigin', 'anonymous');
      replacements.push([tag, next]);
      console.log(`✔ ${rel}: ${url}\n    ${hash}`);
    }
  }

  if (replacements.length) {
    let out = src;
    for (const [a, b] of replacements) out = out.split(a).join(b);
    writeFileSync(file, out);
    changedFiles++;
  }
}

console.log(`\nTags externas encontradas: ${tagsFound} · arquivos alterados: ${changedFiles}`);
if (esmWarnings.length) {
  console.warn('\n⚠ Imports ES de CDN (SRI não se aplica — hospede em /vendor):');
  for (const w of esmWarnings) console.warn('   ' + w);
  if (CHECK) problems += esmWarnings.length;
}
if (problems) {
  console.error(`\n${problems} problema(s).`);
  process.exit(1);
}
console.log('OK');
