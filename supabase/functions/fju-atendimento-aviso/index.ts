import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import nodemailer from "npm:nodemailer@6.9.16";

// Atendimento "Fale com a FJU JAPAN" — avisos por e-mail (Gmail SMTP) e push.
// Chamado só pelo banco (trigger e pg_cron), com o segredo do agendador.
// Eventos:
//   novo      → e-mail + push para a Nacional (tipo, polo, urgente; sem o texto)
//   mensagem  → push para a Nacional (nova mensagem do jovem)
//   resposta  → e-mail + push para o jovem (link para a conversa; sem o texto)
//   atraso    → e-mail + push para a Nacional (atendimentos há 24h+ sem resposta)
// O remetente é sempre fjujapao@gmail.com. A senha de app fica no secret GMAIL_APP_PASSWORD.

const REMETENTE = "fjujapao@gmail.com";
const PAINEL = "https://admin.fju.jp/atendimentos.html";
const SITE = "https://www.fju.jp/atendimento/";
const TIPOS: Record<string, string> = {
  duvida: "Dúvida",
  pedido_ajuda: "Pedido de ajuda",
  pedido_oracao: "Pedido de oração",
  sugestao: "Sugestão",
  problema_site: "Problema no site",
};
const UUID = /^[0-9a-f-]{36}$/;

type Admin = ReturnType<typeof createClient>;

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

function layout(titulo: string, corpo: string, link: string, botao: string) {
  return `<!doctype html><html><body style="margin:0;background:#f3f5fa;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#162b50">
<div style="max-width:520px;margin:0 auto;padding:24px 16px">
<div style="background:#111b30;color:#fff;border-radius:16px 16px 0 0;padding:18px 20px;font-weight:800;letter-spacing:.5px">FJU JAPAN</div>
<div style="background:#fff;border-radius:0 0 16px 16px;padding:22px 20px;border:1px solid #e3e8f2;border-top:0">
<h2 style="margin:0 0 12px;font-size:19px">${esc(titulo)}</h2>${corpo}
<p style="margin:22px 0 4px"><a href="${esc(link)}" style="display:inline-block;background:#2853a2;color:#fff;text-decoration:none;padding:12px 18px;border-radius:12px;font-weight:700">${esc(botao)}</a></p>
</div><p style="color:#7b8aa5;font-size:12px;text-align:center;margin:14px 0 0">FJU CONNECT JAPAN · Este e-mail é automático.</p></div></body></html>`;
}

async function emailsNacional(admin: Admin): Promise<{ ids: string[]; emails: string[] }> {
  const { data, error } = await admin.from("fju_perfis").select("usuario_id").eq("papel", "nacional").eq("ativo", true);
  if (error) throw new Error("perfis: " + JSON.stringify(error));
  const ids = (data ?? []).map((p: { usuario_id: string }) => p.usuario_id);
  const emails: string[] = [];
  for (const id of ids) {
    const { data: u } = await admin.auth.admin.getUserById(id);
    if (u?.user?.email) emails.push(u.user.email);
  }
  return { ids, emails };
}

// Falha de e-mail nunca impede o push (e vice-versa). O teste_email usa a versão que lança erro.
async function enviarEmail(para: string[], assunto: string, html: string, texto: string) {
  try {
    return await enviarEmailOuFalhar(para, assunto, html, texto);
  } catch (e) {
    console.error("E-mail não enviado:", e instanceof Error ? e.message : e);
    return 0;
  }
}

async function enviarEmailOuFalhar(para: string[], assunto: string, html: string, texto: string) {
  const senha = Deno.env.get("GMAIL_APP_PASSWORD");
  if (!senha) throw new Error("GMAIL_APP_PASSWORD não configurado");
  if (!para.length) return 0;
  // Edge Functions bloqueiam as portas 25 e 587: usar SMTPS na 465.
  const transporte = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: REMETENTE, pass: senha.replace(/\s+/g, "") },
  });
  let n = 0;
  for (const destino of para) {
    await transporte.sendMail({ from: `"FJU JAPAN" <${REMETENTE}>`, to: destino, subject: assunto, html, text: texto });
    n++;
  }
  return n;
}

async function push(admin: Admin, ids: string[], corpo: string, url: string, tag: string) {
  const pub = Deno.env.get("VAPID_PUBLIC_KEY"), priv = Deno.env.get("VAPID_PRIVATE_KEY");
  if (!ids.length || !pub || !priv) return 0;
  const { data: aparelhos } = await admin.from("fju_push_inscricoes").select("endpoint, p256dh, auth_key").eq("ativo", true).in("usuario_id", ids);
  if (!aparelhos?.length) return 0;
  webpush.setVapidDetails("mailto:" + REMETENTE, pub, priv);
  const payload = JSON.stringify({ title: "FJU JAPAN", body: corpo, url, tag });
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

async function lerAtendimento(admin: Admin, id: string) {
  const { data, error } = await admin.from("atendimentos")
    .select("id, jovem_id, tipo, urgente, status, polo_id, fju_polos(nome)").eq("id", id).maybeSingle();
  if (error) throw new Error("atendimento: " + JSON.stringify(error));
  return data as null | { id: string; jovem_id: string; tipo: string; urgente: boolean; status: string; fju_polos: { nome: string } | null };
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

    // Teste manual do SMTP: envia um e-mail de teste só para a própria conta remetente.
    if (evento === "teste_email") {
      try {
        const n = await enviarEmailOuFalhar([REMETENTE], "FJU JAPAN · Teste do atendimento",
          layout("Teste de envio", `<p>O envio de e-mails do atendimento "Fale com a FJU JAPAN" está funcionando.</p>`, PAINEL, "Abrir painel"),
          "O envio de e-mails do atendimento está funcionando.");
        return Response.json({ sucesso: true, enviados: n, remetente: REMETENTE });
      } catch (e) {
        return Response.json({ sucesso: false, erro: e instanceof Error ? e.message : String(e) }, { status: 500 });
      }
    }

    if (evento === "atraso") {
      const ids: string[] = Array.isArray(corpo?.ids) ? corpo.ids.filter((x: unknown) => typeof x === "string" && UUID.test(x)) : [];
      if (!ids.length) return Response.json({ error: "Pedido inválido" }, { status: 400 });
      const nac = await emailsNacional(admin);
      const n = ids.length;
      const titulo = n === 1 ? "1 atendimento está há mais de 24h sem resposta" : `${n} atendimentos estão há mais de 24h sem resposta`;
      const lista = ids.map((id) => `<li><a href="${esc(PAINEL + "?id=" + id)}">Abrir atendimento</a></li>`).join("");
      const enviados = await enviarEmail(nac.emails, "FJU JAPAN · Atendimento atrasado",
        layout(titulo, `<p>Um jovem escreveu e ainda não recebeu resposta. Os atendimentos foram marcados como <b>Atrasado</b> no painel.</p><ul>${lista}</ul>`, PAINEL, "Abrir atendimentos"),
        `${titulo}. Abra o painel: ${PAINEL}`);
      const pushes = await push(admin, nac.ids, titulo + ".", PAINEL, "fju-atendimento-atraso");
      return Response.json({ sucesso: true, emails: enviados, pushes });
    }

    const id = String(corpo?.atendimento_id ?? "");
    if (!["novo", "mensagem", "resposta"].includes(evento) || !UUID.test(id)) return Response.json({ error: "Pedido inválido" }, { status: 400 });
    const at = await lerAtendimento(admin, id);
    if (!at) return Response.json({ sucesso: true, motivo: "Atendimento não encontrado" });
    const tipo = TIPOS[at.tipo] ?? at.tipo;
    const polo = at.fju_polos?.nome ?? "Polo não informado";

    if (evento === "novo") {
      const nac = await emailsNacional(admin);
      const urg = at.urgente ? "Sim" : "Não";
      const enviados = await enviarEmail(nac.emails,
        `FJU JAPAN · Novo atendimento${at.urgente ? " (URGENTE)" : ""} · ${tipo}`,
        layout(at.urgente ? "Novo atendimento URGENTE" : "Novo atendimento",
          `<table style="border-collapse:collapse;font-size:15px"><tr><td style="padding:4px 12px 4px 0;color:#6e7f9a">Tipo</td><td><b>${esc(tipo)}</b></td></tr>
<tr><td style="padding:4px 12px 4px 0;color:#6e7f9a">Polo</td><td><b>${esc(polo)}</b></td></tr>
<tr><td style="padding:4px 12px 4px 0;color:#6e7f9a">Urgente</td><td><b style="color:${at.urgente ? "#c0182f" : "inherit"}">${urg}</b></td></tr></table>
<p style="color:#6e7f9a;font-size:13px">Por privacidade, a mensagem só aparece no painel.</p>`,
          PAINEL + "?id=" + at.id, "Abrir no painel"),
        `Novo atendimento. Tipo: ${tipo}. Polo: ${polo}. Urgente: ${urg}. Abra no painel: ${PAINEL}?id=${at.id}`);
      const pushes = await push(admin, nac.ids, `${at.urgente ? "URGENTE · " : ""}Novo atendimento: ${tipo} · ${polo}`, PAINEL + "?id=" + at.id, "fju-atendimento-" + at.id);
      return Response.json({ sucesso: true, emails: enviados, pushes });
    }

    if (evento === "mensagem") {
      const nac = await emailsNacional(admin);
      const pushes = await push(admin, nac.ids, `Nova mensagem em um atendimento (${polo}).`, PAINEL + "?id=" + at.id, "fju-atendimento-" + at.id);
      return Response.json({ sucesso: true, pushes });
    }

    // resposta → jovem
    const { data: u } = await admin.auth.admin.getUserById(at.jovem_id);
    const email = u?.user?.email;
    const link = SITE + "?id=" + at.id;
    const enviados = email ? await enviarEmail([email], "FJU JAPAN respondeu seu atendimento",
      layout("A FJU JAPAN respondeu seu atendimento",
        `<p>Você recebeu uma nova resposta no seu atendimento <b>${esc(tipo)}</b>.</p><p>Toque no botão para ler a conversa na sua My Page.</p>`,
        link, "Ver conversa"),
      `A FJU JAPAN respondeu seu atendimento. Veja a conversa: ${link}`) : 0;
    const pushes = await push(admin, [at.jovem_id], "A FJU JAPAN respondeu seu atendimento.", link, "fju-atendimento-" + at.id);
    return Response.json({ sucesso: true, emails: enviados, pushes });
  } catch (erro) {
    console.error("Erro no aviso de atendimento:", erro instanceof Error ? erro.message : erro);
    return Response.json({ error: "Falha no aviso" }, { status: 500 });
  }
});
