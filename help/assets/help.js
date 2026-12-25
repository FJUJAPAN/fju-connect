// HELP — formulário, acompanhamento e integração com a conta do FJU Connect.
// Visitante sem login: tudo passa pela Edge Function help-publico (nunca acessa o banco direto).
// Membro logado: usa as RPCs help_membro_* com a sessão do FJU Connect (mesmo navegador).
const SUPA = "https://hmacroktklgwkofxsygv.supabase.co";
const CHAVE_PUB = "sb_publishable_mdkfafhpqtthwzU8Hf7u9A_rErx3MFJ";
const FUNCAO = SUPA + "/functions/v1/help-publico";
const LANG = { "pt-BR": "pt", en: "en" }[document.documentElement.lang] || "ja";
const BASE = LANG === "ja" ? "/help/" : `/help/${LANG}/`;
const PAGINA = document.body.dataset.helpPagina;
const SALVOS = "help-fju-casos";

const T = {
  ja: {
    obrigatorio: "相談の種類とメッセージを入力してください。", login: "メールアドレスまたはパスワードが正しくありません。", email_invalido: "メールアドレスの形を確認してください。空欄のままでも送れます。",
    semEmail: "返信はこの画面に表示されます。この端末で7日以内に開いてください。別の端末で見るには、リンクを保存してください。", consentimento: "プライバシーポリシーへの同意が必要です。",
    turnstile: "確認が終わるまで少し待ってから、もう一度送信してください。", enviando: "送信中…",
    limite: "短い時間に送信が多すぎます。しばらくしてからもう一度お試しください。",
    turnstile_invalido: "確認に失敗しました。ページを再読み込みして、もう一度お試しください。",
    turnstile_nao_configurado: "現在、送信を受け付けられません。時間をおいてお試しください。",
    dados_invalidos: "入力内容を確認してください。", nao_encontrado: "受付番号またはキーが正しくありません。",
    falha: "送信できませんでした。時間をおいてもう一度お試しください。", rede: "通信できませんでした。電波の良い場所でもう一度お試しください。",
    recebido: "メッセージを受け付けました", recebidoTxt: "HELPのスタッフが読んで返信します。返信まで時間がかかることがあります。",
    guarde: "この2つは返信を見るために必要です。スクリーンショットやメモで保存してください。",
    protocolo: "受付番号", chave: "キー", link: "相談の画面を開くリンク", copiar: "リンクをコピー", copiado: "コピーしました",
    salvar: "この端末に保存", salvo: "この端末に保存しました", verConversa: "相談の画面を開く",
    emailEnviado: "入力したメールアドレスに、受付番号と相談の画面を開くリンクを送りました。メールが見つからない場合は、迷惑メールフォルダも確認してください。",
    membroEnviado: "あなたの相談はFJU Connectのアカウントに保存されました。",
    estados: { novo: "受付済み", em_atendimento: "対応中", aguardando_pessoa: "返信あり", encerrado: "終了" },
    voce: "あなた", escrevendo: "入力中…", responder: "メッセージを送る", enviar: "送信", carregando: "読み込み中…",
    encerrado: "この相談は終了しています。メッセージを送ると、また相談を続けられます。", novas: "件の新しい返信",
    vazio: "まだ返信はありません。返信が届くとここに表示されます。お知らせメールが届かないときは、迷惑メールフォルダを確認するか、この端末でもう一度この画面を開いてください。", outro: "別の相談を開く",
  },
  en: {
    obrigatorio: "Choose a topic and write your message.", login: "Wrong e-mail or password.", email_invalido: "Please check the e-mail address. You can also leave it empty.",
    semEmail: "The reply will appear here. Open this page on this device within 7 days. To read it on another device, save the link.", consentimento: "You need to agree to the privacy policy.",
    turnstile: "Wait for the check to finish and send again.", enviando: "Sending…",
    limite: "Too many messages in a short time. Please try again later.",
    turnstile_invalido: "The check failed. Reload the page and try again.",
    turnstile_nao_configurado: "We cannot receive messages right now. Please try later.",
    dados_invalidos: "Please check what you typed.", nao_encontrado: "Wrong reference number or key.",
    falha: "Could not send. Please try again later.", rede: "No connection. Try again where the signal is better.",
    recebido: "We received your message", recebidoTxt: "HELP will read it and reply. It may take some time.",
    guarde: "You need these two codes to see the reply. Take a screenshot or write them down.",
    protocolo: "Reference number", chave: "Key", link: "Link to the conversation", copiar: "Copy link", copiado: "Copied",
    salvar: "Save on this device", salvo: "Saved on this device", verConversa: "Open conversation",
    emailEnviado: "We sent the reference number and link to your e-mail. Check your spam folder if you can't find it.",
    membroEnviado: "Your conversation is saved in your FJU Connect account.",
    estados: { novo: "Received", em_atendimento: "In progress", aguardando_pessoa: "Replied", encerrado: "Closed" },
    voce: "You", escrevendo: "Typing…", responder: "Send a message", enviar: "Send", carregando: "Loading…",
    encerrado: "This conversation was closed. If you send a message, it continues.", novas: "new reply(ies)",
    vazio: "No reply yet. When HELP answers, it will appear here. If you do not see our e-mail, check your spam folder or open this page again on this device.", outro: "Open another conversation",
  },
  pt: {
    obrigatorio: "Escolha o assunto e escreva sua mensagem.", login: "E-mail ou senha incorretos.", email_invalido: "Confira o e-mail digitado. Você também pode deixar em branco.",
    semEmail: "A resposta aparece aqui. Volte neste aparelho em até 7 dias. Para ver em outro aparelho, guarde o link.", consentimento: "É preciso concordar com a política de privacidade.",
    turnstile: "Espere a verificação terminar e envie de novo.", enviando: "Enviando…",
    limite: "Muitos envios em pouco tempo. Tente de novo daqui a pouco.",
    turnstile_invalido: "A verificação falhou. Recarregue a página e tente de novo.",
    turnstile_nao_configurado: "No momento não conseguimos receber mensagens. Tente mais tarde.",
    dados_invalidos: "Confira os dados digitados.", nao_encontrado: "Protocolo ou chave incorretos.",
    falha: "Não foi possível enviar. Tente de novo mais tarde.", rede: "Sem conexão. Tente de novo em um lugar com sinal melhor.",
    recebido: "Recebemos sua mensagem", recebidoTxt: "A equipe HELP vai ler e responder. A resposta pode levar algum tempo.",
    guarde: "Você vai precisar destes dois códigos para ver a resposta. Tire um print ou anote.",
    protocolo: "Protocolo", chave: "Chave", link: "Link para abrir a conversa", copiar: "Copiar link", copiado: "Copiado",
    salvar: "Salvar neste aparelho", salvo: "Salvo neste aparelho", verConversa: "Abrir a conversa",
    emailEnviado: "Enviamos o protocolo e o link da conversa para o seu e-mail. Se não encontrar, confira a caixa de spam.",
    membroEnviado: "Sua conversa ficou salva na sua conta do FJU Connect.",
    estados: { novo: "Recebida", em_atendimento: "Em atendimento", aguardando_pessoa: "Respondida", encerrado: "Encerrada" },
    voce: "Você", escrevendo: "Escrevendo…", responder: "Enviar mensagem", enviar: "Enviar", carregando: "Carregando…",
    encerrado: "Esta conversa foi encerrada. Se você enviar uma mensagem, ela continua.", novas: "resposta(s) nova(s)",
    vazio: "Ainda não há resposta. Quando a equipe responder, ela aparece aqui. Se o e-mail de aviso não chegar, olhe a caixa de spam ou abra esta página de novo neste aparelho.", outro: "Abrir outra conversa",
  },
}[LANG];

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, attrs = {}, ...filhos) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v; else if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : v);
  }
  for (const f of filhos) if (f != null) n.append(f);
  return n;
};
const dataHora = (iso) => new Date(iso).toLocaleString({ pt: "pt-BR", en: "en-GB", ja: "ja-JP" }[LANG], { dateStyle: "short", timeStyle: "short" });

// A conversa fica neste aparelho por 7 dias, contados do último acesso.
const PRAZO = 7 * 24 * 3600 * 1000;
function lerSalvos() {
  try {
    const todos = JSON.parse(localStorage.getItem(SALVOS) || "[]");
    const validos = todos.filter((c) => c && c.p && c.k && Date.now() - c.d < PRAZO);
    if (validos.length !== todos.length) localStorage.setItem(SALVOS, JSON.stringify(validos));
    return validos;
  } catch { return []; }
}
function esquecer(p) { try { localStorage.setItem(SALVOS, JSON.stringify(lerSalvos().filter((c) => c.p !== p))); } catch { /* sem armazenamento */ } }
function salvar(p, k) {
  try { const l = lerSalvos().filter((c) => c.p !== p); l.unshift({ p, k, d: Date.now() }); localStorage.setItem(SALVOS, JSON.stringify(l.slice(0, 10))); return true; }
  catch { return false; }
}

async function publico(corpo) {
  let r;
  try { r = await fetch(FUNCAO, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) }); }
  catch { throw new Error("rede"); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || "falha");
  return j;
}

// Cliente do Supabase só quando necessário (páginas de consulta e acompanhamento).
let _db;
async function db() {
  if (_db !== undefined) return _db;
  try {
    const { createClient } = await import("/vendor/supabase-js-2.120.0.esm.js");
    _db = globalThis.fjuSupabaseClient ??= createClient(SUPA, CHAVE_PUB);
  } catch { _db = null; }
  return _db;
}
async function sessao() {
  const c = await db();
  if (!c) return null;
  try { const { data } = await c.auth.getSession(); return data?.session ?? null; } catch { return null; }
}

function mostrarErro(alvo, codigo) {
  alvo.textContent = T[codigo] || T.falha;
  alvo.hidden = false;
}

// ───────────── Página inicial: barra fixa aparece depois do herói ─────────────
if (PAGINA === "inicio") {
  const barra = $(".barra-fixa"), heroi = $(".heroi"), chamada = $(".chamada");
  if (barra && heroi && "IntersectionObserver" in window) {
    let heroiVisivel = true, chamadaVisivel = false;
    const atualizar = () => barra.classList.toggle("visivel", !heroiVisivel && !chamadaVisivel);
    new IntersectionObserver(([e]) => { heroiVisivel = e.isIntersecting; atualizar(); }).observe(heroi);
    if (chamada) new IntersectionObserver(([e]) => { chamadaVisivel = e.isIntersecting; atualizar(); }).observe(chamada);
  }
}

// ───────────── Formulário ─────────────
if (PAGINA === "consulta") iniciarConsulta();
async function iniciarConsulta() {
  const form = $("#form-help"), erro = $("#form-erro"), inicio = $("#chat-inicio"), apagar = $("#chat-apagar");
  const texto = form.elements.texto, continuar = $("#chat-continuar"), dados = $("#chat-dados"), previa = $("#chat-previa");
  const enviarBotao = form.querySelector('button[type="submit"]');
  let membro = false, tokenTs = "", widget, pedido = false, escolha = "", digitacao;
  const resposta = $("#chat-resposta"), menu = $("#chat-menu");
  // A opção escolhida vai na primeira linha da mensagem, para quem atende ver.
  const mensagem = () => [escolha ? `【${escolha}】` : "", texto.value.trim()].filter(Boolean).join("\n");
  // Registrado antes de qualquer espera: o texto nunca segue pelo envio nativo do navegador.
  form.addEventListener("submit", enviarMensagem);
  texto.addEventListener("input", () => {
    crescer(texto);
    if (!dados.hidden) mostrarPrevia();
  });

  const virarMembro = async () => {
    membro = true;
    $("#membro-box").hidden = false;
    $("#login-box").hidden = true;
    form.querySelectorAll(".so-publico").forEach((n) => { n.hidden = true; });
    const c = await db();
    const { data } = await c.rpc("help_meus_atendimentos");
    const aberto = data?.find((a) => a.status !== "encerrado" && Date.now() - new Date(a.ultima_msg_em) < PRAZO);
    if (aberto) oferecerAnterior(() => retomarMembro(aberto.id));
  };

  const abrirChat = () => { $("#antes").hidden = true; $(".chat").hidden = false; window.scrollTo(0, 0); };
  // Cada visita começa nas opções (conversa nova). A anterior só abre se a pessoa pedir.
  const anterior = $("#anterior"), anteriorErro = $("#anterior-erro");
  const oferecerAnterior = (abrir) => {
    anterior.hidden = false;
    anterior.onclick = async () => { anterior.disabled = true; anteriorErro.hidden = true; await abrir(); anterior.disabled = false; };
  };
  const salvo = lerSalvos()[0];
  if (salvo) {
    salvar(salvo.p, salvo.k); // o prazo de 7 dias conta do último acesso
    oferecerAnterior(() => retomar(salvo));
  }
  if (await sessao()) await virarMembro();
  else prepararLogin(virarMembro);
  continuar.disabled = false;
  enviarBotao.disabled = false;

  const pular = $("#chat-pular");
  pular.disabled = false;
  pular.addEventListener("click", () => { abrirChat(); texto.focus(); });

  function mostrarConversa(conv, enviar, recarregar) {
    abrirChat();
    inicio.hidden = true;
    $("#conversa").hidden = false;
    desenharConversa(conv, enviar, recarregar);
  }

  async function retomar({ p, k }) {
    const acesso = { protocolo: p, chave: k };
    try {
      const conv = await publico({ acao: "conversa", ...acesso });
      salvar(p, k);
      mostrarConversa(conv, (txt) => publico({ acao: "responder", ...acesso, texto: txt }), () => publico({ acao: "conversa", ...acesso }));
      apagar.hidden = false;
      apagar.onclick = () => { esquecer(p); location.reload(); };
    } catch (e) {
      if (e.message === "nao_encontrado") { esquecer(p); anterior.hidden = true; }
      mostrarErro($("#antes").hidden ? erro : anteriorErro, e.message);
    }
  }

  async function retomarMembro(id) {
    const c = await db();
    const ler = async (nome, args) => { const r = await c.rpc(nome, args); if (r.error) throw new Error("falha"); return r.data; };
    try {
      mostrarConversa(await ler("help_membro_conversa", { p_atendimento: id }),
        (txt) => ler("help_membro_responder", { p_atendimento: id, p_texto: txt }),
        () => ler("help_membro_conversa", { p_atendimento: id }));
    } catch (e) { mostrarErro($("#antes").hidden ? erro : anteriorErro, e.message); }
  }

  // Sem e-mail, o link é a única forma de abrir a conversa em outro aparelho.
  function avisarSemEmail(link) {
    const botao = el("button", { type: "button", class: "btn btn-secundario", text: T.copiar });
    botao.onclick = async () => {
      try { await navigator.clipboard.writeText(link); botao.textContent = T.copiado; }
      catch { window.prompt(T.link, link); }
    };
    $("#conversa").prepend(el("div", { class: "aviso sem-email" }, el("p", { text: T.semEmail }), botao));
  }

  function mostrarPrevia() {
    previa.textContent = mensagem();
    previa.hidden = !previa.textContent;
  }
  menu.querySelectorAll("[data-opcao]").forEach((b) => b.addEventListener("click", () => escolher(b)));
  function escolher(botao) {
    abrirChat();
    escolha = botao.textContent;
    menu.querySelectorAll("[data-opcao]").forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
    // Como numa conversa: 2 segundos de pausa, "escrevendo…" por 4 segundos e então a resposta.
    clearTimeout(digitacao);
    dados.hidden = true;
    resposta.hidden = true;
    mostrarPrevia();
    previa.scrollIntoView({ behavior: "smooth", block: "nearest" });
    digitacao = setTimeout(() => {
      resposta.replaceChildren(el("span", { class: "digitando", role: "img", "aria-label": T.escrevendo }, el("i"), el("i"), el("i")));
      resposta.hidden = false;
      resposta.scrollIntoView({ behavior: "smooth", block: "nearest" });
      digitacao = setTimeout(() => {
        resposta.textContent = botao.dataset.resposta;
        pedirDados();
        resposta.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 4000);
    }, 2000);
  }
  // Veio do menu da página inicial (?o=...).
  const pedida = new URLSearchParams(location.search).get("o");
  const botaoPedido = [...menu.querySelectorAll("[data-opcao]")].find((b) => b.dataset.opcao === pedida);
  if (botaoPedido && !inicio.hidden) escolher(botaoPedido);

  // Passo 2: a mensagem aparece como balão e pedimos o que falta.
  continuar.addEventListener("click", () => {
    if (!mensagem()) return texto.focus();
    pedirDados();
    dados.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  function pedirDados() {
    erro.hidden = true;
    mostrarPrevia();
    dados.hidden = false;
    continuar.hidden = true;
    if (!membro && !pedido) {
      pedido = true;
      const render = () => {
        if (typeof window.turnstile?.render !== "function") return setTimeout(render, 300);
        widget = window.turnstile.render("#help-turnstile", {
          sitekey: form.dataset.sitekey, language: LANG === "pt" ? "pt-br" : LANG, theme: "light",
          callback: (t) => { tokenTs = t; }, "expired-callback": () => { tokenTs = ""; }, "error-callback": () => { tokenTs = ""; },
        });
      };
      render();
    }
  }

  async function enviarMensagem(ev) {
    ev.preventDefault();
    if (enviarBotao.disabled) return;
    erro.hidden = true;
    const d = Object.fromEntries(new FormData(form));
    d.texto = mensagem();
    if (!d.texto) return mostrarErro(erro, "obrigatorio");
    if (!membro && d.email?.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email.trim())) return mostrarErro(erro, "email_invalido");
    if (!form.elements.consentimento.checked) return mostrarErro(erro, "consentimento");
    if (!membro && !tokenTs) return mostrarErro(erro, "turnstile");
    const rotulo = enviarBotao.textContent;
    enviarBotao.disabled = true; enviarBotao.textContent = T.enviando;
    try {
      if (membro) {
        const c = await db();
        const { data, error } = await c.rpc("help_membro_abrir", {
          p_tema: d.tema, p_texto: d.texto.trim(), p_identificado: d.identificado !== "nao",
          p_apelido: d.apelido?.trim() || null, p_idioma: LANG,
        });
        if (error) throw new Error(String(error.message).includes("HELP_LIMITE") ? "limite" : "falha");
        await retomarMembro(data.id);
      } else {
        const r = await publico({
          acao: "abrir", turnstile: tokenTs, tema: d.tema, texto: d.texto.trim(), idioma: LANG,
          apelido: d.apelido || null, faixa_etaria: d.faixa_etaria || null, provincia: d.provincia || null, email: d.email?.trim() || null,
        });
        salvar(r.protocolo, r.chave);
        await retomar({ p: r.protocolo, k: r.chave });
        if (!d.email?.trim()) avisarSemEmail(`${location.origin}${BASE}acompanhar/#p=${r.protocolo}&k=${r.chave}`);
        // Se a leitura falhar logo após o envio, a pessoa ainda recebe o link.
        if (!inicio.hidden) location.href = `${BASE}acompanhar/#p=${r.protocolo}&k=${r.chave}`;
      }
    } catch (e) {
      mostrarErro(erro, e.message);
      if (widget !== undefined && window.turnstile) { window.turnstile.reset(widget); tokenTs = ""; }
    } finally { enviarBotao.disabled = false; enviarBotao.textContent = rotulo; }
  }
}

// ───────────── Na hora de sair, um convite (uma vez por visita) ─────────────
// O navegador não deixa trocar o texto ao fechar a aba; por isso o convite aparece no botão
// "voltar", no logotipo e quando o mouse sai pelo alto. Nunca impede a pessoa de sair.
if (PAGINA === "inicio" || PAGINA === "consulta") prepararSaida();
function prepararSaida() {
  const janela = $("#saida"), marca = $(".marca");
  if (!janela?.showModal) return;
  const MOSTRADO = "help-saida";
  const jaFalou = () => lerSalvos().length > 0 || $("#conversa")?.hidden === false;
  const pode = () => { try { return !sessionStorage.getItem(MOSTRADO) && !jaFalou(); } catch { return false; } };
  let destino = null, armado = false;
  const mostrar = (aoSair) => {
    sessionStorage.setItem(MOSTRADO, "1");
    destino = aoSair;
    janela.showModal();
  };
  $("#saida-sair").addEventListener("click", () => { janela.close(); destino?.(); });
  // Só depois de um toque: o navegador ignora entradas de histórico criadas sem a pessoa agir.
  document.addEventListener("click", (ev) => {
    if (armado || !pode() || ev.target.closest("a")) return;
    armado = true;
    history.pushState({ helpSaida: true }, "");
  });
  window.addEventListener("popstate", () => {
    if (!armado || location.hash) return;
    armado = false;
    if (pode()) mostrar(() => history.back());
    else history.back();
  });
  marca?.addEventListener("click", (ev) => {
    if (PAGINA !== "consulta" || !pode()) return;
    ev.preventDefault();
    mostrar(() => { location.href = marca.href; });
  });
  document.documentElement.addEventListener("mouseleave", (ev) => { if (ev.clientY <= 0 && pode()) mostrar(null); });
}

const crescer = (area) => { area.style.height = "auto"; area.style.height = Math.min(area.scrollHeight + 4, 140) + "px"; };

// ───────────── Entrar com a conta do FJU Connect ─────────────
function prepararLogin(aoEntrar) {
  const box = $("#login-box"), abrir = $("#login-botao"), form = $("#form-login"), erro = $("#login-erro");
  box.hidden = false;
  abrir.addEventListener("click", () => {
    form.hidden = !form.hidden;
    abrir.setAttribute("aria-expanded", String(!form.hidden));
    if (!form.hidden) form.elements.email.focus();
  });
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    erro.hidden = true;
    const botao = form.querySelector('button[type="submit"]');
    botao.disabled = true;
    try {
      const c = await db();
      if (!c) return mostrarErro(erro, "rede");
      const { error } = await c.auth.signInWithPassword({ email: form.elements.email.value.trim(), password: form.elements.senha.value });
      if (error) return mostrarErro(erro, "login");
      form.elements.senha.value = "";
      box.hidden = true;
      await aoEntrar();
    } catch { mostrarErro(erro, "rede"); }
    finally { botao.disabled = false; }
  });
}

// ───────────── Acompanhamento ─────────────
if (PAGINA === "acompanhar") iniciarAcompanhar();
async function iniciarAcompanhar() {
  const form = $("#form-abrir"), erro = $("#abrir-erro");
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const p = form.elements.protocolo.value.trim().toUpperCase(), k = form.elements.chave.value.trim().toLowerCase();
    if (!p || !k) return;
    location.hash = `p=${p}&k=${k}`;
  });
  window.addEventListener("hashchange", () => abrirPeloHash(erro));
  form.querySelector('button[type="submit"]').disabled = false;

  const caso = new URLSearchParams(location.search).get("caso");
  if (await sessao()) await listarMembro(caso);
  else prepararLogin(() => listarMembro(caso));
  listarSalvos();
  if (location.hash.includes("p=")) abrirPeloHash(erro);
}

async function abrirPeloHash(erro) {
  const h = new URLSearchParams(location.hash.slice(1));
  const p = (h.get("p") || "").toUpperCase(), k = (h.get("k") || "").toLowerCase();
  if (!p || !k) return;
  erro.hidden = true;
  const alvo = $("#conversa");
  alvo.hidden = false; alvo.replaceChildren(el("p", { text: T.carregando }));
  try {
    const conv = await publico({ acao: "conversa", protocolo: p, chave: k });
    salvar(p, k);
    desenharConversa(conv, (txt) => publico({ acao: "responder", protocolo: p, chave: k, texto: txt }),
      () => publico({ acao: "conversa", protocolo: p, chave: k }));
    $("#form-abrir").hidden = true;
  } catch (e) {
    alvo.hidden = true;
    mostrarErro(erro, e.message);
    $("#form-abrir").hidden = false;
  }
}

async function listarMembro(casoInicial) {
  const c = await db();
  const { data, error } = await c.rpc("help_meus_atendimentos");
  if (error || !data?.length) return;
  const box = $("#lista-membro"), ul = box.querySelector("ul");
  ul.replaceChildren(...data.map((a) => el("li", {}, el("button", { type: "button", onclick: () => abrirMembro(a.id) },
    el("span", {}, el("b", { text: a.protocolo }), " · ", dataHora(a.ultima_msg_em)),
    el("span", { class: "tag", text: a.nao_lidas ? `${a.nao_lidas} ${T.novas}` : T.estados[a.status] || a.status })))));
  box.hidden = false;
  if (casoInicial && data.some((a) => a.id === casoInicial)) abrirMembro(casoInicial);
}

async function abrirMembro(id) {
  const c = await db(), alvo = $("#conversa");
  alvo.hidden = false; alvo.replaceChildren(el("p", { text: T.carregando }));
  const { data, error } = await c.rpc("help_membro_conversa", { p_atendimento: id });
  if (error) { alvo.replaceChildren(el("p", { class: "erro", text: T.falha })); return; }
  desenharConversa(data, async (txt) => {
    const r = await c.rpc("help_membro_responder", { p_atendimento: id, p_texto: txt });
    if (r.error) throw new Error("falha");
    return r.data;
  }, async () => {
    const r = await c.rpc("help_membro_conversa", { p_atendimento: id });
    if (r.error) throw new Error("falha");
    return r.data;
  });
  alvo.scrollIntoView({ behavior: "smooth", block: "start" });
}

function listarSalvos() {
  const l = lerSalvos();
  if (!l.length) return;
  const box = $("#lista-salvos"), ul = box.querySelector("ul");
  ul.replaceChildren(...l.map((c) => el("li", {}, el("a", { href: `#p=${c.p}&k=${c.k}` },
    el("b", { text: c.p }), el("span", { class: "tag", text: dataHora(c.d) })))));
  box.hidden = false;
}

let relogio;
function desenharConversa(conv, enviar, recarregar) {
  const alvo = $("#conversa");
  const msgs = el("div", { class: "msgs chat-corpo", "aria-live": "polite" });
  let assinatura = "";
  const preencher = (c) => {
    const nova = JSON.stringify([c.status, (c.mensagens || []).length]);
    if (nova === assinatura) return;
    assinatura = nova;
    msgs.replaceChildren(...(c.mensagens || []).map((m) => {
      const ehEquipe = m.autor_tipo === "equipe";
      return el("div", { class: "msg " + (ehEquipe ? "equipe" : "voce") },
        ehEquipe ? el("span", { class: "autor", text: "HELP" }) : null,
        m.texto, el("small", { text: dataHora(m.criado_em) }));
    }));
    if (!(c.mensagens || []).some((m) => m.autor_tipo === "equipe")) msgs.append(el("p", { class: "ajuda", text: T.vazio }));
    avisoFim.hidden = c.status !== "encerrado";
    msgs.scrollTop = msgs.scrollHeight;
  };
  const avisoFim = el("p", { class: "aviso", text: T.encerrado, hidden: true });
  const area = el("textarea", { rows: 1, maxlength: 4000, "aria-label": T.responder, placeholder: T.responder });
  area.addEventListener("input", () => crescer(area));
  const erro = el("p", { class: "erro", role: "alert", hidden: true });
  const botao = el("button", { class: "chat-enviar", type: "submit", "aria-label": T.enviar, text: "➤" });
  const form = el("form", { class: "chat-form", method: "post" }, erro, el("div", { class: "chat-barra" }, area, botao));
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const txt = area.value.trim();
    if (!txt || botao.disabled) return;
    botao.disabled = true; erro.hidden = true;
    try { const c = await enviar(txt); area.value = ""; crescer(area); preencher(c); }
    catch (e) { mostrarErro(erro, e.message); }
    finally { botao.disabled = false; }
  });
  alvo.replaceChildren(msgs, avisoFim, form);
  preencher(conv);

  // Busca respostas novas com a tela aberta (45s respeita o limite de leituras por hora).
  clearInterval(relogio);
  document.removeEventListener("visibilitychange", desenharConversa.aoVoltar);
  if (!recarregar) return;
  const atualizar = async () => {
    if (document.hidden || !alvo.contains(msgs)) return;
    try { preencher(await recarregar()); } catch { /* tenta de novo no próximo ciclo */ }
  };
  desenharConversa.aoVoltar = atualizar;
  document.addEventListener("visibilitychange", atualizar);
  relogio = setInterval(atualizar, 45000);
}
