// FJU JAPAN — recebe relatórios de violação de CSP / COEP enviados pelos navegadores.
// Aceita os dois formatos:
//   - application/csp-report      (diretiva report-uri, Firefox/Safari)
//   - application/reports+json    (Reporting API / report-to, Chrome/Edge)
// Os relatórios aparecem nos logs da função na Vercel (Logs → filtro "[csp-report]").

const MAX_BYTES = 64 * 1024;
const MAX_REPORTS = 20;

function readBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body !== undefined && req.body !== null) {
      return resolve(typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
    }
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BYTES) {
        reject(new Error('too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const clip = (v, n = 300) => (typeof v === 'string' ? v.slice(0, n) : v);

function normalize(entry) {
  // Formato report-uri: { "csp-report": {...} }
  if (entry && entry['csp-report']) {
    const r = entry['csp-report'];
    return {
      type: 'csp',
      page: clip(r['document-uri']),
      directive: clip(r['effective-directive'] || r['violated-directive'], 80),
      blocked: clip(r['blocked-uri']),
      source: clip(r['source-file']),
      line: r['line-number'],
      disposition: r.disposition,
      sample: clip(r['script-sample'], 80),
    };
  }
  // Formato Reporting API: { type, url, body: {...} }
  const b = (entry && entry.body) || {};
  return {
    type: clip(entry && entry.type, 40),
    page: clip(b.documentURL || (entry && entry.url)),
    directive: clip(b.effectiveDirective || b.violatedDirective || b.destination, 80),
    blocked: clip(b.blockedURL || b.blockedURI),
    source: clip(b.sourceFile),
    line: b.lineNumber,
    disposition: b.disposition,
    sample: clip(b.sample, 80),
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).end();
  }

  const type = String(req.headers['content-type'] || '').toLowerCase();
  if (!/(application\/csp-report|application\/reports\+json|application\/json)/.test(type)) {
    return res.status(415).end();
  }

  let raw;
  try {
    raw = await readBody(req);
  } catch {
    return res.status(413).end();
  }

  try {
    const data = JSON.parse(raw);
    const list = (Array.isArray(data) ? data : [data]).slice(0, MAX_REPORTS);
    for (const entry of list) {
      console.log('[csp-report]', JSON.stringify(normalize(entry)));
    }
  } catch {
    return res.status(400).end();
  }

  return res.status(204).end();
};
