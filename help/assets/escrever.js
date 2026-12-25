// HELP — tela privada para escrever e publicar mensagens. Quem pode gravar é decidido no banco (RLS).
import { createClient } from "/vendor/supabase-js-2.120.0.esm.js";

const c = globalThis.fjuSupabaseClient ??= createClient("https://hmacroktklgwkofxsygv.supabase.co", "sb_publishable_mdkfafhpqtthwzU8Hf7u9A_rErx3MFJ");
const BASE = "https://www.fju.jp/help/mensagens/";
const $ = (s) => document.querySelector(s);
const entrar = $("#entrar"), editor = $("#editor"), form = $("#form-texto"), lista = $("#lista"), aviso = $("#aviso"), postar = $("#postar-x");
let atual = null;

const falar = (texto, erro = false) => { aviso.textContent = texto; aviso.className = erro ? "erro" : "aviso"; aviso.hidden = !texto; };

async function iniciar() {
  const { data } = await c.auth.getSession();
  if (!data?.session) { entrar.hidden = false; return; }
  const { data: nacional, error } = await c.rpc("help_eh_nacional");
  if (error) return falar("Não foi possível conferir o seu acesso. Tente de novo mais tarde.", true);
  if (!nacional) { entrar.hidden = false; return falar("Esta conta não pode publicar. Entre com a conta Nacional.", true); }
  entrar.hidden = true; editor.hidden = false;
  await listar();
}

$("#form-entrar").addEventListener("submit", async (ev) => {
  ev.preventDefault(); falar("");
  const f = ev.target.elements;
  const { error } = await c.auth.signInWithPassword({ email: f.email.value.trim(), password: f.senha.value });
  if (error) return falar("E-mail ou senha incorretos.", true);
  f.senha.value = "";
  await iniciar();
});

async function listar() {
  const { data, error } = await c.from("help_publicacoes").select("*").order("id", { ascending: false }).limit(100);
  if (error) return falar("Não foi possível carregar os textos.", true);
  lista.replaceChildren(...data.map((p) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "opcao";
    b.textContent = `${p.publicado ? "No ar" : "Rascunho"} · ${p.titulo}`;
    b.onclick = () => abrir(p);
    return b;
  }));
}

function abrir(p) {
  atual = p;
  form.elements.titulo.value = p?.titulo ?? "";
  form.elements.texto.value = p?.texto ?? "";
  form.elements.idioma.value = p?.idioma ?? "ja";
  $("#tirar").hidden = !p?.publicado;
  postar.hidden = !p?.publicado;
  if (p?.publicado) postar.href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(p.titulo)}&url=${encodeURIComponent(BASE + p.id + "/")}`;
  $("#ver").hidden = !p?.publicado;
  if (p?.publicado) $("#ver").href = `/help/mensagens/${p.id}/`;
  falar("");
  window.scrollTo(0, 0);
}

async function gravar(publicado) {
  if (!form.reportValidity()) return;
  const f = form.elements;
  const linha = { titulo: f.titulo.value.trim(), texto: f.texto.value.trim(), idioma: f.idioma.value, publicado };
  if (!linha.titulo || !linha.texto) return falar("Escreva o título e o texto.", true);
  const botoes = form.querySelectorAll("button");
  botoes.forEach((b) => { b.disabled = true; });
  const pedido = atual ? c.from("help_publicacoes").update(linha).eq("id", atual.id) : c.from("help_publicacoes").insert(linha);
  const { data, error } = await pedido.select().single();
  botoes.forEach((b) => { b.disabled = false; });
  if (error) return falar("Não foi salvo. Confira a conexão e tente de novo.", true);
  abrir(data);
  falar(publicado ? "Publicado. Agora você pode tocar em “Postar no X”." : "Salvo como rascunho. Não aparece no site.");
  await listar();
}

form.addEventListener("submit", (ev) => {
  ev.preventDefault();
  if (confirm("Publicar no site? Qualquer pessoa poderá ler.")) gravar(true);
});
$("#rascunho").onclick = () => gravar(false);
$("#tirar").onclick = () => { if (confirm("Tirar este texto do site?")) gravar(false); };
$("#novo").onclick = () => abrir(null);

iniciar();
