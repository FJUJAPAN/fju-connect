import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

// HELP — porta de entrada do visitante sem login.
// O navegador nunca acessa o banco direto: esta função valida tudo e chama as RPCs com service_role.
// Ações (POST JSON):
//   { acao: "abrir", turnstile, tema, texto, email, apelido?, idioma?, faixa_etaria?, provincia? }  (e-mail obrigatório)
//       → { protocolo, chave }   (a chave só existe nesta resposta; o banco guarda apenas o hash)
//   { acao: "conversa",  protocolo, chave }          → conversa (sem notas internas)
//   { acao: "responder", protocolo, chave, texto }   → conversa atualizada
// Proteções: Turnstile (Cloudflare) ao abrir, limite por hora por IP (só o hash do IP é guardado),
// origem restrita ao site, validação de tamanho e de valores.

const ORIGENS = new Set([
  "https://www.fju.jp", "https://fju.jp", "https://fju-connect.vercel.app",
  "http://localhost:3000", "http://localhost:5173", "http://127.0.0.1:5500",
]);
const TEMAS = new Set(["relacionamentos", "familia", "escola_trabalho", "vida_no_japao", "futuro", "fe", "conversar", "outro"]);
const FAIXAS = new Set(["ate_17", "18_24", "25_30", "31_mais"]);
const LIMITES = { abrir: 5, responder: 90, conversa: 120 } as const;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PROTOCOLO_RE = /^HELP-[A-HJ-NP-Z2-9]{6}$/;
const CHAVE_RE = /^[0-9a-f]{36}$/;
const REMETENTE = "fjujapao@gmail.com";
const SITE = "https://www.fju.jp/help";

function cors(origem: string | null) {
  const h: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "Cache-Control": "no-store",
  };
  if (origem && ORIGENS.has(origem)) h["Access-Control-Allow-Origin"] = origem;
  return h;
}

function resposta(origem: string | null, corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...cors(origem), "Content-Type": "application/json" } });
}

function texto(v: unknown, max: number) {
  if (typeof v !== "string") return null;
  const t = v.replace(/\u0000/g, "").trim();
  return t.length >= 1 && t.length <= max ? t : null;
}

function opcional(v: unknown, max: number) {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  if (!t) return null;
  return t.length <= max ? t : undefined;
}

async function sha256(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

function ipDe(req: Request) {
  return (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "").trim() || "sem-ip";
}

async function turnstileOk(token: unknown, ip: string) {
  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (!secret) return { ok: false, erro: "turnstile_nao_configurado" };
  if (typeof token !== "string" || token.length < 10 || token.length > 4096) return { ok: false, erro: "turnstile_invalido" };
  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token);
  if (ip !== "sem-ip") form.append("remoteip", ip);
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  const j = await r.json().catch(() => ({}));
  return j?.success === true ? { ok: true } : { ok: false, erro: "turnstile_invalido" };
}

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

// E-mail de confirmação para quem informou e-mail: leva o link pessoal (protocolo + chave no #, que não vai para servidores).
async function emailConfirmacao(para: string, idioma: string, protocolo: string, chave: string) {
  const senha = Deno.env.get("GMAIL_APP_PASSWORD");
  if (!senha) return;
  const pt = idioma === "pt";
  const en = idioma === "en";
  const link = `${SITE}/${pt ? "pt/" : en ? "en/" : ""}acompanhar/#p=${protocolo}&k=${chave}`;
  const assunto = pt ? "HELP · Recebemos sua mensagem" : en ? "HELP · We received your message" : "HELP｜メッセージを受け付けました";
  const corpo = pt
    ? `<p>Recebemos sua mensagem. A equipe HELP vai ler e responder por aqui.</p><p>Seu protocolo: <b>${esc(protocolo)}</b></p><p>Guarde este e-mail: o botão abaixo abre a sua conversa.</p>`
    : en
    ? `<p>We received your message. HELP will read it and reply here.</p><p>Your reference number: <b>${esc(protocolo)}</b></p><p>Keep this e-mail: the button below opens your conversation.</p>`
    : `<p>メッセージを受け付けました。HELPのスタッフが読んで、ここから返信します。</p><p>受付番号：<b>${esc(protocolo)}</b></p><p>このメールは保存してください。下のボタンから相談の画面を開けます。</p>`;
  const botao = pt ? "Abrir minha conversa" : en ? "Open my conversation" : "相談の画面を開く";
  const html = `<!doctype html><html><body style="margin:0;background:#fffbea;font-family:system-ui,-apple-system,'Hiragino Sans','Noto Sans JP',sans-serif;color:#1d1d1f">
<div style="max-width:520px;margin:0 auto;padding:24px 16px">
<div style="background:#FFC400;color:#1d1d1f;border-radius:16px 16px 0 0;padding:16px 20px;font-weight:900;letter-spacing:.5px">HELP</div>
<div style="background:#fff;border-radius:0 0 16px 16px;padding:22px 20px;border:1px solid #f1e3a8;border-top:0">${corpo}
<p style="margin:22px 0 4px"><a href="${esc(link)}" style="display:inline-block;background:#1d1d1f;color:#fff;text-decoration:none;padding:12px 18px;border-radius:12px;font-weight:700">${esc(botao)}</a></p>
<p style="margin:18px 0 0;font-size:14px">${pt ? "Se for urgente, ligue" : en ? "If it is urgent, call" : "急ぎのときは、お電話ください"}：<a href="tel:+819099471661"><b>090-9947-1661</b></a></p>
</div><p style="color:#8a7a3c;font-size:12px;text-align:center;margin:14px 0 0">${pt ? "Este e-mail é automático." : en ? "This is an automatic e-mail." : "このメールは自動送信です。"}</p></div></body></html>`;
  const transporte = nodemailer.createTransport({
    host: "smtp.gmail.com", port: 465, secure: true,
    auth: { user: REMETENTE, pass: senha.replace(/\s+/g, "") },
  });
  await transporte.sendMail({
    from: `"HELP" <${REMETENTE}>`, to: para, subject: assunto, html,
    text: `${assunto}\n${pt ? "Protocolo" : en ? "Reference number" : "受付番号"}: ${protocolo}\n${link}`,
  });
}

Deno.serve(async (req) => {
  const origem = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origem) });
  if (req.method !== "POST") return resposta(origem, { erro: "metodo" }, 405);
  if (!origem || !ORIGENS.has(origem)) return resposta(origem, { erro: "origem" }, 403);

  const corpo = await req.json().catch(() => null);
  if (!corpo || typeof corpo !== "object") return resposta(origem, { erro: "pedido_invalido" }, 400);
  const acao = String((corpo as Record<string, unknown>).acao ?? "");
  if (!Object.hasOwn(LIMITES, acao)) return resposta(origem, { erro: "pedido_invalido" }, 400);
  const c = corpo as Record<string, unknown>;

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey, {
    global: { headers: { apikey: serviceKey } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const ip = ipDe(req);
    const chaveIp = await sha256((Deno.env.get("FJU_CRON_SECRET") ?? "help") + "|" + ip);
    const { data: dentro, error: eLim } = await admin.rpc("help_limite_ok",
      { p_chave: chaveIp, p_acao: acao, p_max: LIMITES[acao as keyof typeof LIMITES] });
    if (eLim) throw eLim;
    if (dentro !== true) return resposta(origem, { erro: "limite" }, 429);

    if (acao === "abrir") {
      const ts = await turnstileOk(c.turnstile, ip);
      if (!ts.ok) return resposta(origem, { erro: ts.erro }, 400);
      const msg = texto(c.texto, 4000);
      const tema = typeof c.tema === "string" && TEMAS.has(c.tema) ? c.tema : "outro";
      const idioma = c.idioma === "pt" ? "pt" : c.idioma === "en" ? "en" : "ja";
      const faixa = typeof c.faixa_etaria === "string" && FAIXAS.has(c.faixa_etaria) ? c.faixa_etaria : null;
      const apelido = opcional(c.apelido, 40);
      const provincia = opcional(c.provincia, 20);
      const email = opcional(c.email, 254);
      if (!email) return resposta(origem, { erro: "email_obrigatorio" }, 400);
      if (!msg || apelido === undefined || provincia === undefined || email === undefined || !EMAIL_RE.test(email)) {
        return resposta(origem, { erro: "dados_invalidos" }, 400);
      }
      const { data, error } = await admin.rpc("help_publico_abrir", {
        p_tema: tema, p_texto: msg, p_apelido: apelido, p_idioma: idioma,
        p_faixa: faixa, p_provincia: provincia, p_email: email,
      });
      if (error) throw error;
      const protocolo = (data as { protocolo: string }).protocolo;
      const chave = (data as { token: string }).token;
      if (email) await emailConfirmacao(email, idioma, protocolo, chave).catch((e) => console.error("E-mail de confirmação:", e?.message ?? e));
      return resposta(origem, { protocolo, chave });
    }

    const protocolo = typeof c.protocolo === "string" ? c.protocolo.trim().toUpperCase() : "";
    const chave = typeof c.chave === "string" ? c.chave.trim().toLowerCase() : "";
    if (!PROTOCOLO_RE.test(protocolo) || !CHAVE_RE.test(chave)) return resposta(origem, { erro: "nao_encontrado" }, 404);

    if (acao === "conversa") {
      const { data, error } = await admin.rpc("help_publico_conversa", { p_protocolo: protocolo, p_token: chave });
      if (error) {
        if (error.message?.includes("HELP_NAO_ENCONTRADO")) return resposta(origem, { erro: "nao_encontrado" }, 404);
        throw error;
      }
      return resposta(origem, data);
    }

    const msg = texto(c.texto, 4000);
    if (!msg) return resposta(origem, { erro: "dados_invalidos" }, 400);
    const { data, error } = await admin.rpc("help_publico_responder", { p_protocolo: protocolo, p_token: chave, p_texto: msg });
    if (error) {
      if (error.message?.includes("HELP_NAO_ENCONTRADO")) return resposta(origem, { erro: "nao_encontrado" }, 404);
      throw error;
    }
    return resposta(origem, data);
  } catch (e) {
    console.error("help-publico:", e instanceof Error ? e.message : JSON.stringify(e));
    return resposta(origem, { erro: "falha" }, 500);
  }
});
