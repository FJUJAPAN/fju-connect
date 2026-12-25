import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import nodemailer from "npm:nodemailer@6.9.16";

// HELP — avisos por e-mail (Gmail SMTP) e notificação push.
// Chamado só pelo banco (triggers das RPCs e pg_cron), com o segredo do agendador.
// Nenhum aviso leva o texto da conversa.
// Eventos:
//   novo      → e-mail + push para a equipe HELP (supervisores, atendentes ativos e Nacional)
//   mensagem  → push para o responsável do caso (ou para a equipe, se o caso ainda não tem responsável);
//               se o caso for urgente, também e-mail
//   resposta  → e-mail (e push, se for membro) para a pessoa
//   atraso    → e-mail + push para supervisores e responsáveis; repete até haver resposta
//               (urgente: de hora em hora; normal: após 24h e depois a cada 12h)
//   teste_email → e-mail de teste só para a própria conta remetente
// Remetente sempre fjujapao@gmail.com (secret GMAIL_APP_PASSWORD).

const REMETENTE = "fjujapao@gmail.com";
const PAINEL = "https://admin.fju.jp/help-painel.html";
const SITE = "https://www.fju.jp/help";
const UUID = /^[0-9a-f-]{36}$/;
const TEMAS: Record<string, string> = {
  relacionamentos: "Relacionamentos", familia: "Família", escola_trabalho: "Escola / trabalho",
  vida_no_japao: "Vida no Japão", futuro: "Futuro", fe: "Fé", conversar: "Quer conversar", outro: "Outro",
};

type Admin = ReturnType<typeof createClient>;
type Caso = { id: string; protocolo: string; origem: string; idioma: string; tema: string; prioridade: string; atribuido_a: string | null };

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

function layout(titulo: string, corpo: string, link: string, botao: string, rodape: string) {
  return `<!doctype html><html><body style="margin:0;background:#fffbea;font-family:system-ui,-apple-system,'Hiragino Sans','Noto Sans JP',sans-serif;color:#1d1d1f">
<div style="max-width:520px;margin:0 auto;padding:24px 16px">
<div style="background:#FFC400;color:#1d1d1f;border-radius:16px 16px 0 0;padding:16px 20px;font-weight:900;letter-spacing:.5px">HELP</div>
<div style="background:#fff;border-radius:0 0 16px 16px;padding:22px 20px;border:1px solid #f1e3a8;border-top:0">
<h2 style="margin:0 0 12px;font-size:19px">${esc(titulo)}</h2>${corpo}
<p style="margin:22px 0 4px"><a href="${esc(link)}" style="display:inline-block;background:#1d1d1f;color:#fff;text-decoration:none;padding:12px 18px;border-radius:12px;font-weight:700">${esc(botao)}</a></p>
</div><p style="color:#8a7a3c;font-size:12px;text-align:center;margin:14px 0 0">${esc(rodape)}</p></div></body></html>`;
}

async function enviarEmailOuFalhar(para: string[], assunto: string, html: string, texto: string) {
  const senha = Deno.env.get("GMAIL_APP_PASSWORD");
  if (!senha) throw new Error("GMAIL_APP_PASSWORD não configurado");
  if (!para.length) return 0;
  const transporte = nodemailer.createTransport({
    host: "smtp.gmail.com", port: 465, secure: true,
    auth: { user: REMETENTE, pass: senha.replace(/\s+/g, "") },
  });
  let n = 0;
  for (const destino of [...new Set(para)]) {
    await transporte.sendMail({ from: `"HELP" <${REMETENTE}>`, to: destino, subject: assunto, html, text: texto });
    n++;
  }
  return n;
}

async function enviarEmail(para: string[], assunto: string, html: string, texto: string) {
  try { return await enviarEmailOuFalhar(para, assunto, html, texto); }
  catch (e) { console.error("E-mail não enviado:", e instanceof Error ? e.message : e); return 0; }
}

async function push(admin: Admin, ids: string[], corpo: string, url: string, tag: string) {
  const pub = Deno.env.get("VAPID_PUBLIC_KEY"), priv = Deno.env.get("VAPID_PRIVATE_KEY");
  if (!ids.length || !pub || !priv) return 0;
  const { data: aparelhos } = await admin.from("fju_push_inscricoes").select("endpoint, p256dh, auth_key").eq("ativo", true).in("usuario_id", ids);
  if (!aparelhos?.length) return 0;
  webpush.setVapidDetails("mailto:" + REMETENTE, pub, priv);
  const payload = JSON.stringify({ title: "HELP", body: corpo, url, tag });
  let n = 0;
  for (const a of aparelhos) {
    try {
      await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth_key } }, payload);
      n++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await admin.from("fju_push_inscricoes").update({ ativo: false }).eq("endpoint", a.endpoint);
    }
  }
  return n;
}

async function emailsDe(admin: Admin, ids: string[]) {
  const emails: string[] = [];
  for (const id of [...new Set(ids)]) {
    const { data: u } = await admin.auth.admin.getUserById(id);
    if (u?.user?.email) emails.push(u.user.email);
  }
  return emails;
}

// Equipe = Nacional + help_equipe ativa. somenteSupervisores restringe a Nacional + supervisores.
async function equipe(admin: Admin, somenteSupervisores = false) {
  const { data: nac } = await admin.from("fju_perfis").select("usuario_id").eq("papel", "nacional").eq("ativo", true);
  let q = admin.from("help_equipe").select("usuario_id, funcao").eq("ativo", true);
  if (somenteSupervisores) q = q.eq("funcao", "supervisor");
  const { data: eq } = await q;
  return [...new Set([...(nac ?? []), ...(eq ?? [])].map((x: { usuario_id: string }) => x.usuario_id))];
}

async function lerCaso(admin: Admin, id: string) {
  const { data, error } = await admin.from("help_atendimentos")
    .select("id, protocolo, origem, idioma, tema, prioridade, atribuido_a").eq("id", id).maybeSingle();
  if (error) throw new Error("caso: " + JSON.stringify(error));
  return data as Caso | null;
}

function resumoEquipe(c: Caso) {
  const linhas = [
    ["Protocolo", c.protocolo],
    ["Tema", TEMAS[c.tema] ?? c.tema],
    ["Idioma", c.idioma === "pt" ? "Português" : c.idioma === "en" ? "Inglês" : "Japonês"],
    ["Origem", c.origem === "membro" ? "Membro do FJU Connect" : "Site público"],
  ].map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#8a7a3c">${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join("");
  return `<table style="border-collapse:collapse;font-size:15px">${linhas}</table>
<p style="color:#8a7a3c;font-size:13px">Por privacidade, a mensagem só aparece no painel HELP.</p>`;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return Response.json({ error: "Método não permitido" }, { status: 405 });
  const segredo = Deno.env.get("FJU_CRON_SECRET");
  if (!segredo || req.headers.get("x-cron-secret") !== segredo) return Response.json({ error: "Não autorizado" }, { status: 401 });
  try {
    const corpo = await req.json().catch(() => ({}));
    const evento = String(corpo?.evento ?? "");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey, {
      global: { headers: { apikey: serviceKey } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (evento === "teste_email") {
      try {
        const n = await enviarEmailOuFalhar([REMETENTE], "HELP · Teste de envio",
          layout("Teste de envio", "<p>Os avisos do HELP estão funcionando.</p>", PAINEL, "Abrir painel HELP", "Este e-mail é automático."),
          "Os avisos do HELP estão funcionando.");
        return Response.json({ sucesso: true, enviados: n });
      } catch (e) {
        return Response.json({ sucesso: false, erro: e instanceof Error ? e.message : String(e) }, { status: 500 });
      }
    }

    if (evento === "atraso") {
      const ids: string[] = Array.isArray(corpo?.ids) ? corpo.ids.filter((x: unknown) => typeof x === "string" && UUID.test(x)) : [];
      if (!ids.length) return Response.json({ error: "Pedido inválido" }, { status: 400 });
      const { data: casos } = await admin.from("help_atendimentos").select("id, protocolo, atribuido_a, prioridade").in("id", ids);
      const destinos = [...await equipe(admin, true), ...(casos ?? []).map((c: { atribuido_a: string | null }) => c.atribuido_a).filter(Boolean) as string[]];
      const n = ids.length;
      const urgente = (casos ?? []).some((c: { prioridade: string }) => c.prioridade === "alta");
      const titulo = (urgente ? "URGENTE · " : "") + (n === 1 ? "1 caso espera resposta" : `${n} casos esperam resposta`);
      const lista = (casos ?? []).map((c: { id: string; protocolo: string }) =>
        `<li><a href="${esc(PAINEL + "?id=" + c.id)}">${esc(c.protocolo)}</a></li>`).join("");
      const emails = await enviarEmail(await emailsDe(admin, destinos), `HELP · ${titulo}`,
        layout(titulo, `<p>Alguém escreveu e ainda espera resposta.</p><ul>${lista}</ul>`, PAINEL, "Abrir painel HELP", "Este e-mail é automático."),
        `${titulo}. Abra o painel: ${PAINEL}`);
      const pushes = await push(admin, destinos, titulo + ".", PAINEL, "help-atraso");
      return Response.json({ sucesso: true, emails, pushes });
    }

    const id = String(corpo?.atendimento_id ?? "");
    if (!["novo", "mensagem", "resposta"].includes(evento) || !UUID.test(id)) return Response.json({ error: "Pedido inválido" }, { status: 400 });
    const caso = await lerCaso(admin, id);
    if (!caso) return Response.json({ sucesso: true, motivo: "Caso não encontrado" });
    const linkPainel = PAINEL + "?id=" + caso.id;
    const marca = caso.prioridade === "alta" ? "URGENTE · " : "";

    if (evento === "novo") {
      const destinos = await equipe(admin);
      const emails = await enviarEmail(await emailsDe(admin, destinos),
        `${marca}HELP · Novo caso · ${TEMAS[caso.tema] ?? caso.tema}`,
        layout(marca + "Novo caso no HELP", resumoEquipe(caso), linkPainel, "Abrir no painel HELP", "Este e-mail é automático."),
        `Novo caso no HELP (${caso.protocolo}). Abra no painel: ${linkPainel}`);
      const pushes = await push(admin, destinos, `${marca}Novo caso: ${TEMAS[caso.tema] ?? caso.tema} (${caso.protocolo})`, linkPainel, "help-" + caso.id);
      return Response.json({ sucesso: true, emails, pushes });
    }

    if (evento === "mensagem") {
      const destinos = caso.atribuido_a ? [caso.atribuido_a] : await equipe(admin);
      const emails = marca ? await enviarEmail(await emailsDe(admin, destinos), `${marca}HELP · Nova mensagem`,
        layout(marca + "Nova mensagem", resumoEquipe(caso), linkPainel, "Abrir no painel HELP", "Este e-mail é automático."),
        `${marca}Nova mensagem no caso ${caso.protocolo}: ${linkPainel}`) : 0;
      const pushes = await push(admin, destinos, `${marca}Nova mensagem no caso ${caso.protocolo}.`, linkPainel, "help-" + caso.id);
      return Response.json({ sucesso: true, emails, pushes });
    }

    // resposta → pessoa (sem o texto)
    const pt = caso.idioma === "pt", en = caso.idioma === "en";
    const pasta = pt ? "pt/" : en ? "en/" : "";
    const titulo = pt ? "A equipe HELP respondeu sua mensagem" : en ? "HELP replied to your message" : "HELPから返信が届きました";
    const rodape = pt ? "Este e-mail é automático." : en ? "This is an automatic e-mail." : "このメールは自動送信です。";
    const { data: vinculo } = await admin.from("help_vinculos_membro").select("usuario_id").eq("atendimento_id", caso.id).maybeSingle();
    if (vinculo?.usuario_id) {
      const link = `${SITE}/${pasta}acompanhar/?caso=${caso.id}`;
      const emails = await enviarEmail(await emailsDe(admin, [vinculo.usuario_id]), titulo,
        layout(titulo, pt ? "<p>Entre no FJU Connect para ler a resposta.</p>" : en ? "<p>Log in to FJU Connect to read the reply.</p>" : "<p>FJU Connectにログインして返信を確認してください。</p>",
          link, pt ? "Ler a resposta" : en ? "Read the reply" : "返信を見る", rodape),
        `${titulo}: ${link}`);
      const pushes = await push(admin, [vinculo.usuario_id], titulo + (pt || en ? "." : "。"), link, "help-" + caso.id);
      return Response.json({ sucesso: true, emails, pushes });
    }
    const { data: acesso } = await admin.from("help_acessos").select("contato_email").eq("atendimento_id", caso.id).maybeSingle();
    if (!acesso?.contato_email) return Response.json({ sucesso: true, emails: 0, motivo: "Sem e-mail de contato" });
    // Link pessoal direto para a conversa (a chave é decifrada só aqui, pela função de avisos).
    const { data: chave } = await admin.rpc("help_chave_para_aviso", { p_atendimento: caso.id });
    const link = chave
      ? `${SITE}/${pasta}acompanhar/#p=${caso.protocolo}&k=${chave}`
      : `${SITE}/${pasta}acompanhar/`;
    const corpoPessoa = pt
      ? `<p>Seu protocolo: <b>${esc(caso.protocolo)}</b></p><p>Toque no botão abaixo para ler a resposta e continuar a conversa.</p>`
      : en
      ? `<p>Your reference number: <b>${esc(caso.protocolo)}</b></p><p>Tap the button below to read the reply and continue.</p>`
      : `<p>受付番号：<b>${esc(caso.protocolo)}</b></p><p>下のボタンから返信を確認して、そのまま相談を続けられます。</p>`;
    const emails = await enviarEmail([acesso.contato_email], titulo,
      layout(titulo, corpoPessoa + (pt ? "<p>Se for urgente, ligue: <b>090-9947-1661</b></p>" : en ? "<p>If it is urgent, call: <b>090-9947-1661</b></p>" : "<p>急ぎのときは、お電話ください：<b>090-9947-1661</b></p>"),
        link, pt ? "Abrir minha conversa" : en ? "Open my conversation" : "相談の画面を開く", rodape),
      `${titulo} (${caso.protocolo}): ${link}`);
    return Response.json({ sucesso: true, emails });
  } catch (erro) {
    console.error("help-aviso:", erro instanceof Error ? erro.message : erro);
    return Response.json({ error: "Falha no aviso" }, { status: 500 });
  }
});
