// HELP — páginas das mensagens publicadas, montadas no servidor para o Google conseguir ler.
// Lê só o que está publicado, com a chave pública (a mesma do navegador).
import { MOLDE } from './_help-molde.js';

const SUPA = 'https://hmacroktklgwkofxsygv.supabase.co';
const CHAVE_PUB = 'sb_publishable_mdkfafhpqtthwzU8Hf7u9A_rErx3MFJ';
const SITE = 'https://www.fju.jp';
const BASE = `${SITE}/help/mensagens/`;
const HTML_LANG = { ja: 'ja', pt: 'pt-BR', en: 'en' };
const LISTA = { titulo: 'メッセージ', descricao: 'つらいとき、ひとりだと感じるときに読んでほしい、HELPからのメッセージ。' };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const resumo = (t, n = 110) => { const s = t.replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
const data = (iso) => new Date(iso).toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo', year: 'numeric', month: 'long', day: 'numeric' });
export const paragrafos = (t) => t.replace(/\r/g, '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
  .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('\n');

function pagina({ titulo, descricao, url, corpo, jsonld, indexar = true }) {
  const valores = {
    TITULO: esc(titulo), DESCRICAO: esc(descricao), URL: esc(url), CORPO: corpo,
    ROBOTS: indexar ? '' : '<meta name="robots" content="noindex">',
    JSONLD: jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : '',
  };
  return MOLDE.replace(/\{\{(\w+)\}\}/g, (_, k) => valores[k] ?? '');
}

async function ler(consulta) {
  const r = await fetch(`${SUPA}/rest/v1/help_publicacoes?publicado=is.true&${consulta}`, { headers: { apikey: CHAVE_PUB } });
  if (!r.ok) throw new Error(`banco ${r.status}`);
  return r.json();
}

function enviar(res, status, tipo, corpo, cache = 's-maxage=60, stale-while-revalidate=600') {
  res.statusCode = status;
  res.setHeader('Content-Type', tipo);
  res.setHeader('Cache-Control', status === 200 ? `public, max-age=0, ${cache}` : 'no-store');
  res.end(corpo);
}
const HTML = 'text/html; charset=utf-8';

export default async function handler(req, res) {
  const q = new URL(req.url, SITE).searchParams;
  const n = req.query?.n ?? q.get('n');
  const sitemap = (req.query?.sitemap ?? q.get('sitemap')) != null;
  try {
    if (sitemap) {
      const itens = await ler('select=id,atualizado_em&order=id.desc&limit=1000');
      return enviar(res, 200, 'application/xml; charset=utf-8', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${BASE}</loc></url>
${itens.map((p) => `<url><loc>${BASE}${Number(p.id)}/</loc><lastmod>${p.atualizado_em.slice(0, 10)}</lastmod></url>`).join('\n')}
</urlset>
`);
    }

    if (n != null) {
      const [p] = /^\d{1,12}$/.test(n) ? await ler(`id=eq.${n}&select=*`) : [];
      if (!p) return enviar(res, 404, HTML, pagina({ titulo: 'ページが見つかりません｜HELP', descricao: LISTA.descricao, url: BASE, indexar: false,
        corpo: `<h1>ページが見つかりません</h1><p><a href="/help/mensagens/">メッセージ一覧へ</a></p>` }));
      const url = `${BASE}${p.id}/`;
      const x = `https://twitter.com/intent/tweet?text=${encodeURIComponent(p.titulo)}&url=${encodeURIComponent(url)}`;
      return enviar(res, 200, HTML, pagina({
        titulo: `${p.titulo}｜HELP`, descricao: resumo(p.texto), url,
        jsonld: { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.titulo, inLanguage: HTML_LANG[p.idioma],
          datePublished: p.publicado_em, dateModified: p.atualizado_em, mainEntityOfPage: url,
          author: { '@type': 'Organization', name: 'HELP', url: `${SITE}/help/` } },
        corpo: `<p class="ajuda"><a href="/help/mensagens/">← メッセージ一覧</a></p>
<article lang="${HTML_LANG[p.idioma]}"><h1>${esc(p.titulo)}</h1><p class="ajuda">${data(p.publicado_em)}</p>
${paragrafos(p.texto)}</article>
<p><a class="btn btn-escuro btn-largo" href="/help/consulta/">話してみる</a></p>
<p><a class="btn btn-secundario btn-largo" href="${esc(x)}" target="_blank" rel="noopener">Xでシェアする</a></p>`,
      }));
    }

    const itens = await ler('select=id,idioma,titulo,texto,publicado_em&order=publicado_em.desc&limit=100');
    return enviar(res, 200, HTML, pagina({
      titulo: `${LISTA.titulo}｜HELP`, descricao: LISTA.descricao, url: BASE, indexar: itens.length > 0,
      corpo: `<h1>${LISTA.titulo}</h1><p>${LISTA.descricao}</p>` + (itens.length
        ? itens.map((p) => `<article class="cartao publicacao" lang="${HTML_LANG[p.idioma]}"><h2><a href="/help/mensagens/${Number(p.id)}/">${esc(p.titulo)}</a></h2>
<p class="ajuda">${data(p.publicado_em)}</p><p>${esc(resumo(p.texto))}</p></article>`).join('\n')
        : '<p class="ajuda">まだメッセージはありません。</p>'),
    }));
  } catch (e) {
    console.error('help-mensagens:', e?.message ?? e);
    return enviar(res, 503, HTML, pagina({ titulo: 'HELP', descricao: LISTA.descricao, url: BASE, indexar: false,
      corpo: '<h1>ただいま表示できません</h1><p>少し時間をおいて、もう一度お試しください。</p><p><a href="/help/">HELPトップへ</a></p>' }));
  }
}
