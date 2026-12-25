// Gera as páginas estáticas do HELP a partir de textos.ja.json e textos.pt.json.
// Uso: node scripts/help/gerar-help.mjs   (rodar na raiz do repositório e commitar o resultado)
// Cada idioma tem a sua própria URL com HTML pronto (bom para o Google); as versões se ligam só por hreflang.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const DOMINIO = "https://www.fju.jp";
const SITE_KEY = "0x4AAAAAAGymBMrKSfo-iEe5";
const VERSAO = "20261227-1";
const TEL = "090-9947-1661";
const TEL_LINK = "tel:+819099471661";
const HORARIO = ""; // horário em que as respostas costumam sair, no Japão. Vazio = não mostra.
const QUANDO = { ja: (h) => `返信はおもに${h}（日本時間）です`, pt: (h) => `Costumo responder das ${h} (Japão)`, en: (h) => `Replies usually go out ${h} (Japan time)` };
const horario = (lang) => HORARIO ? QUANDO[lang](HORARIO) : "";

const T = {
  ja: JSON.parse(readFileSync(join(RAIZ, "scripts/help/textos.ja.json"), "utf8")),
  pt: JSON.parse(readFileSync(join(RAIZ, "scripts/help/textos.pt.json"), "utf8")),
  en: JSON.parse(readFileSync(join(RAIZ, "scripts/help/textos.en.json"), "utf8")),
};

// Rótulos do formulário e da página de acompanhamento (texto fixo do HTML).
const LINGUAS = ["ja", "pt", "en"];
const NOMES = { ja: "日本語", pt: "Português", en: "English" };

const F = {
  ja: {
    tema: "相談の種類", escolha: "選んでください", mensagem: "メッセージ", mensagemAjuda: "4000文字まで",
    opcionalTitulo: "任意の項目（書かなくても大丈夫です）", apelido: "ニックネーム", faixa: "年代", provincia: "お住まいの都道府県",
    naoInformar: "答えない", email: "メールアドレス（任意）",
    emailAjuda: "入力すると、返信が届いたときにお知らせします。空欄でも送れます。名前は必要ありません。",
    consentimento: "<a href=\"{priv}\">プライバシーポリシー</a>に同意します（健康や信仰など、書いた内容を相談のために取り扱うことを含みます）", enviar: "送信する",
    membroTitulo: "FJU Connectにログイン中です", membroSim: "名前を出して相談する", membroNao: "名前を出さずに相談する",
    membroAjuda: "名前を出さずに相談すると、スタッフにはあなたの名前は表示されません。",
    protocolo: "受付番号", chave: "キー", abrir: "返信を見る", meusCasos: "あなたの相談",
    salvos: "この端末に保存した相談", ou: "受付番号とキーを入力",
    semJs: "このページを使うにはJavaScriptを有効にしてください。",
    pular: "選ばずに書く", anterior: "前の会話を開く", saidaTitulo: "本当に話さなくて大丈夫ですか？", saidaTexto: "一言だけでも大丈夫です。いつでも戻ってきてください。", saidaConversar: "話してみる", saidaSair: "今はやめておく", urgente: "急ぎのときは、お電話ください：", chatSub: "返信まで時間がかかることがあります", chatApagar: "この端末から消す",
    chatOla: "こんにちは。下から選ぶか、そのまま書いてください。最初の案内は自動ですが、送ったあとはHELPの担当者が読んで返信します。", chatEscreva: "メッセージを入力",
    chatQuase: "あと少しです。内容を確認して送ってください。", chatSalvo: "この会話は、この端末に7日間保存されます。共有の端末では「この端末から消す」を押してください。", urgenteNota: "すぐに出られないこともあります。",
    loginBotao: "FJU Connectの会員はログイン", loginEmail: "メールアドレス", loginSenha: "パスワード", loginEntrar: "ログインする",
  },
  en: {
    tema: "Topic", escolha: "Choose one", mensagem: "Message", mensagemAjuda: "Up to 4000 characters",
    opcionalTitulo: "Optional (you can leave this empty)", apelido: "Nickname", faixa: "Age", provincia: "Prefecture",
    naoInformar: "Prefer not to say", email: "E-mail (optional)",
    emailAjuda: "If you add it, we tell you when there is a reply. You can leave it empty. Your name is not needed.",
    consentimento: "I agree to the <a href=\"{priv}\">privacy policy</a>, including the use of what I write about health or faith to support me", enviar: "Send",
    membroTitulo: "You are logged in to FJU Connect", membroSim: "Send with my name", membroNao: "Send without identifying myself",
    membroAjuda: "If you send without identifying yourself, staff will not see your name.",
    protocolo: "Reference number", chave: "Key", abrir: "See reply", meusCasos: "Your conversations",
    salvos: "Conversations saved on this device", ou: "Enter your reference number and key",
    semJs: "Please enable JavaScript to use this page.",
    pular: "Write without choosing", anterior: "Open my previous conversation", saidaTitulo: "Are you sure you don't want to talk?", saidaTexto: "One sentence is enough. You can come back any time.", saidaConversar: "I want to talk", saidaSair: "Not now", urgente: "If it is urgent, call:", urgenteNota: "The call may not be answered right away.", chatSub: "A reply may take some time", chatApagar: "Erase from this device",
    chatOla: "Hi. Choose an option or just write. These first lines are automatic; after you send, a person at HELP reads and replies.", chatEscreva: "Write your message",
    chatQuase: "Almost there. Check and send:", chatSalvo: "This conversation stays on this device for 7 days. On someone else's device, tap \"Erase from this device\".",
    loginBotao: "FJU Connect member? Log in", loginEmail: "E-mail", loginSenha: "Password", loginEntrar: "Log in",
  },
  pt: {
    tema: "Assunto", escolha: "Escolha uma opção", mensagem: "Mensagem", mensagemAjuda: "Até 4000 caracteres",
    opcionalTitulo: "Opcional (não precisa preencher)", apelido: "Apelido", faixa: "Idade", provincia: "Província onde mora",
    naoInformar: "Prefiro não dizer", email: "E-mail (opcional)",
    emailAjuda: "Se informar, avisamos quando houver resposta. Pode deixar em branco. Seu nome não é necessário.",
    consentimento: "Concordo com a <a href=\"{priv}\">política de privacidade</a>, inclusive com o uso do que eu escrever sobre saúde ou fé para me atender", enviar: "Enviar",
    membroTitulo: "Você está logado no FJU Connect", membroSim: "Enviar com meu nome", membroNao: "Enviar sem me identificar",
    membroAjuda: "Se você enviar sem se identificar, a equipe não vê o seu nome.",
    protocolo: "Protocolo", chave: "Chave", abrir: "Ver resposta", meusCasos: "Suas conversas",
    salvos: "Conversas salvas neste aparelho", ou: "Digite o protocolo e a chave",
    semJs: "Para usar esta página, ative o JavaScript.",
    pular: "Escrever sem escolher", anterior: "Abrir minha conversa anterior", saidaTitulo: "Você tem certeza que não quer conversar?", saidaTexto: "Pode ser só uma frase. E você pode voltar quando quiser.", saidaConversar: "Quero conversar", saidaSair: "Agora não", urgente: "Se for urgente, ligue:", chatSub: "A resposta pode levar algum tempo", chatApagar: "Apagar deste aparelho",
    chatOla: "Oi. Escolha uma opção ou escreva direto. Estas primeiras frases são automáticas; depois que você enviar, uma pessoa do HELP lê e responde.", chatEscreva: "Escreva sua mensagem",
    chatQuase: "Falta pouco. Confira e envie:", chatSalvo: "Esta conversa fica salva neste aparelho por 7 dias. Em aparelho de outra pessoa, toque em \"Apagar deste aparelho\".", urgenteNota: "Pode acontecer de a ligação não ser atendida na hora.",
    loginBotao: "Sou membro do FJU Connect: entrar", loginEmail: "E-mail", loginSenha: "Senha", loginEntrar: "Entrar",
  },
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const url = (lang, pagina = "") => `${DOMINIO}${T[lang].base}${pagina ? pagina + "/" : ""}`;

function cabeca(lang, pagina, { title, description, indexar = true, jsonld = [] }) {
  const t = T[lang];
  const alternos = indexar
    ? LINGUAS.map((l) => `<link rel="alternate" hreflang="${T[l].htmlLang}" href="${url(l, pagina)}">`).join("\n  ") +
      `\n  <link rel="alternate" hreflang="x-default" href="${url("ja", pagina)}">`
    : "";
  return `<!doctype html>
<html lang="${t.htmlLang}" class="help">
<head>
  <meta charset="utf-8">
  <script src="/novo-endereco.js?v=20261205-github"></script>
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#FFC400">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  ${indexar ? "" : '<meta name="robots" content="noindex, nofollow">'}
  <link rel="canonical" href="${url(lang, pagina)}">
  ${alternos}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="HELP">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url(lang, pagina)}">
  <meta property="og:image" content="${DOMINIO}/help/assets/og-help-${lang}.jpg?v=2">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:locale" content="${t.ogLocale}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/help/assets/carta.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/help/assets/icone-180.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700;900&display=swap">
  <link rel="stylesheet" href="/help/assets/help.css?v=${VERSAO}">
${jsonld.map((j) => `  <script type="application/ld+json">${JSON.stringify(j)}</script>`).join("\n")}
</head>`;
}

function topo(lang, atual) {
  const t = T[lang];
  const item = (p, rotulo, cls = "") =>
    `<a href="${t.base}${p}/" class="${cls}${atual === p ? " ativo" : ""}"${atual === p ? ' aria-current="page"' : ""}>${esc(rotulo)}</a>`;
  return `<body data-help-pagina="${atual || "inicio"}">
<a class="pular" href="#conteudo">${{ ja: "本文へ移動", pt: "Ir para o conteúdo", en: "Skip to content" }[lang]}</a>
<header class="topo">
  <div class="topo-in">
    <a class="marca" href="${t.base}" aria-label="${esc(t.nav.inicio)}">
      <img src="/help/assets/carta.svg" alt="" width="30" height="40">
      <span class="marca-txt"><b>HELP</b></span>
    </a>
    <nav class="topo-nav" aria-label="HELP">
      ${item("acompanhar", t.nav.acompanhar, "link")}
      ${item("consulta", t.nav.consulta, "botao-topo")}
    </nav>
  </div>
</header>
<main id="conteudo">`;
}

function rodape(lang) {
  const t = T[lang], f = F[lang];
  return `</main>
<dialog id="saida" class="saida" aria-labelledby="saida-titulo">
  <h2 id="saida-titulo">${esc(f.saidaTitulo)}</h2>
  <p>${esc(f.saidaTexto)}</p>
  <a class="btn btn-escuro btn-largo" href="${t.base}consulta/?o=conversar">${esc(f.saidaConversar)}</a>
  <button id="saida-sair" type="button" class="btn btn-secundario btn-largo">${esc(f.saidaSair)}</button>
  <p class="ajuda">${esc(f.urgente)} <a href="${TEL_LINK}">${TEL}</a></p>
</dialog>
<footer class="rodape">
  <div class="rodape-in">
    <div class="rodape-marca"><img src="/help/assets/carta.svg" alt="" width="24" height="32"><b>HELP</b></div>
    <p>${esc(t.rodape.operador)}</p>
    <p>${esc(t.rodape.contato)}：<a href="${TEL_LINK}">${TEL}</a></p>
    <p class="rodape-links">${LINGUAS.filter((l) => l !== lang).map((l) => `<a href="${T[l].base}" hreflang="${T[l].htmlLang}" lang="${T[l].htmlLang}">${NOMES[l]}</a>`).join("")}</p>
    <p class="rodape-links"><a href="/help/mensagens/">${{ ja: "メッセージ", pt: "Mensagens", en: "Messages" }[lang]}</a><a href="${t.base}privacidade/">${esc(t.rodape.privacidade)}</a></p>
    <p class="copy">© 2026 HELP</p>
  </div>
</footer>
<script type="module" src="/help/assets/help.js?v=${VERSAO}"></script>
</body>
</html>
`;
}

// Telefone para quem tem pressa (único número publicado no HELP).
function urgente(lang) {
  const f = F[lang];
  return `<p class="aviso urgente">${esc(f.urgente)} <a href="${TEL_LINK}"><b>${TEL}</b></a><br><small>${esc(f.urgenteNota)}</small></p>`;
}

function loginBox(lang) {
  const f = F[lang];
  return `<div id="login-box" class="login-box" hidden>
      <button id="login-botao" class="btn btn-secundario btn-largo" type="button" aria-expanded="false" aria-controls="form-login">${esc(f.loginBotao)}</button>
      <form id="form-login" class="form cartao" method="post" novalidate hidden>
        <label class="campo"><span>${esc(f.loginEmail)}</span><input name="email" type="email" autocomplete="username" required></label>
        <label class="campo"><span>${esc(f.loginSenha)}</span><input name="senha" type="password" autocomplete="current-password" required></label>
        <p id="login-erro" class="erro" role="alert" hidden></p>
        <button class="btn btn-escuro btn-largo" type="submit">${esc(f.loginEntrar)}</button>
      </form>
    </div>`;
}

function organizacao() {
  return { "@type": "Organization", "@id": `${DOMINIO}/help/#org`, name: "HELP", url: `${DOMINIO}/help/`,
    logo: `${DOMINIO}/help/assets/icone-512.png`, telephone: "+81-90-9947-1661" };
}

function landing(lang) {
  const t = T[lang], L = t.landing;
  const jsonld = [
    { "@context": "https://schema.org", "@graph": [
      organizacao(),
      { "@type": "WebSite", "@id": `${DOMINIO}/help/#site`, name: "HELP", url: url(lang), inLanguage: t.htmlLang, publisher: { "@id": `${DOMINIO}/help/#org` } },
      { "@type": "WebPage", name: L.title, url: url(lang), description: L.description, inLanguage: t.htmlLang,
        isPartOf: { "@id": `${DOMINIO}/help/#site` }, about: { "@id": `${DOMINIO}/help/#org` } },
      { "@type": "FAQPage", mainEntity: L.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ] },
  ];
  const lista = (itens, tag = "ul", cls = "") => `<${tag}${cls ? ` class="${cls}"` : ""}>${itens.map((i) => `<li>${esc(i)}</li>`).join("")}</${tag}>`;
  return cabeca(lang, "", { title: L.title, description: L.description, jsonld }) + "\n" + topo(lang, "") + `
<section class="heroi">
  <div class="heroi-in">
    <div class="heroi-txt">
      <p class="idiomas">${LINGUAS.map((l) => l === lang ? `<b aria-current="true">${NOMES[l]}</b>` : `<a href="${T[l].base}" lang="${T[l].htmlLang}">${NOMES[l]}</a>`).join("")}</p>
      <p class="selo">HELP</p>
      <h1>${L.h1}</h1>
      <p class="sub">${esc(L.subtitulo)}</p>
      <div id="opcoes">
        <p class="menu-titulo">${esc(t.menu.titulo)}</p>
        <div class="menu">${t.menu.opcoes.map(([k, rotulo]) => `<a class="opcao" href="${t.base}consulta/?o=${k}">${esc(rotulo)}</a>`).join("")}</div>
      </div>
      <div class="acoes">
        <a class="btn btn-principal" href="${t.base}consulta/">${esc(L.botao)}</a>
        <a class="btn btn-secundario" href="${t.base}acompanhar/">${esc(L.botao2)}</a>
      </div>
      ${horario(lang) ? `<p class="sub">${esc(horario(lang))}</p>` : ""}
      ${urgente(lang)}
    </div>
    <div class="heroi-carta" aria-hidden="true"><div class="carta-grande"><span>HELP</span></div></div>
  </div>
</section>

<section class="bloco">
  <div class="bloco-in duas">
    <div><h2>${esc(L.sobreTitulo)}</h2><p>${esc(L.sobre)}</p></div>
    <div class="cartao"><h2>${esc(L.temasTitulo)}</h2>${lista(L.temas, "ul", "lista-check")}</div>
  </div>
</section>

<section class="bloco bloco-creme">
  <div class="bloco-in">
    <h2>${esc(L.passosTitulo)}</h2>
    ${lista(L.passos, "ol", "passos")}
  </div>
</section>

<section class="bloco">
  <div class="bloco-in duas">
    <div class="cartao"><h2>${esc(L.confiancaTitulo)}</h2>${lista(L.confianca, "ul", "lista-check")}</div>
    <div><h2>${esc(L.respostasTitulo)}</h2><p>${esc(L.respostas)}</p></div>
  </div>
</section>

<section class="bloco bloco-creme">
  <div class="bloco-in">
    <h2>${esc(L.faqTitulo)}</h2>
    <div class="faq">${L.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>
  </div>
</section>

<section class="chamada">
  <div class="bloco-in">
    <p>${L.chamada}</p>
    <a class="btn btn-escuro" href="${t.base}consulta/">${esc(L.botao)}</a>
  </div>
</section>
<div class="barra-fixa"><a class="btn btn-escuro" href="${t.base}consulta/">${esc(L.botao)}</a></div>
` + rodape(lang);
}

// Conversa em formato de chat: a pessoa escreve primeiro; e-mail e consentimento vêm depois.
function consulta(lang) {
  const t = T[lang], C = t.consulta, f = F[lang];
  const opcoes = (pares) => pares.map(([v, r]) => `<option value="${esc(v)}">${esc(r)}</option>`).join("");
  return cabeca(lang, "consulta", { title: C.title, description: C.description,
    jsonld: [{ "@context": "https://schema.org", "@type": "WebPage", name: C.title, url: url(lang, "consulta"), inLanguage: t.htmlLang, description: C.description }] }) +
    `\n  <script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>\n` +
    topo(lang, "consulta") + `
<section id="antes" class="pagina">
  <div class="pagina-in">
    <h1>${esc(t.menu.titulo)}</h1>
    ${urgente(lang)}
    <p><button id="anterior" type="button" class="btn btn-escuro btn-largo" hidden>${esc(f.anterior)}</button></p>
    <p id="anterior-erro" class="erro" role="alert" hidden></p>
    <div id="chat-menu" class="menu">
      ${t.menu.opcoes.map(([k, rotulo, resposta]) => `<button type="button" class="opcao" data-opcao="${k}" data-resposta="${esc(resposta)}">${esc(rotulo)}</button>`).join("")}
    </div>
    <p><button id="chat-pular" type="button" class="btn btn-secundario btn-largo" disabled>${esc(f.pular)}</button></p>
    ${loginBox(lang)}
  </div>
</section>
<section class="chat" hidden>
  <div class="chat-topo">
    <span class="chat-avatar" aria-hidden="true">H</span>
    <div class="chat-nome"><b>HELP</b><small>${esc(horario(lang) || f.chatSub)}</small></div>
    <button id="chat-apagar" class="chat-link" type="button" hidden>${esc(f.chatApagar)}</button>
  </div>
  <p class="chat-urgente">${esc(f.urgente)} <a href="${TEL_LINK}"><b>${TEL}</b></a>　${esc(f.urgenteNota)}</p>
  <noscript><p class="aviso">${esc(f.semJs)}</p></noscript>

  <div id="chat-inicio" class="chat-area">
    <div class="chat-corpo">
      <div class="msg equipe">${esc(f.chatOla)}</div>
      <div id="chat-previa" class="msg voce" hidden></div>
      <div id="chat-resposta" class="msg equipe" aria-live="polite" hidden></div>
    </div>

    <form id="form-help" class="chat-form" method="post" novalidate data-sitekey="${SITE_KEY}">
      <div id="chat-dados" class="chat-dados" hidden>
        <p class="chat-passo">${esc(f.chatQuase)}</p>
        <div id="membro-box" class="membro" hidden>
          <p class="membro-titulo">${esc(f.membroTitulo)}</p>
          <label class="radio"><input type="radio" name="identificado" value="sim" checked> ${esc(f.membroSim)}</label>
          <label class="radio"><input type="radio" name="identificado" value="nao"> ${esc(f.membroNao)}</label>
          <p class="ajuda">${esc(f.membroAjuda)}</p>
        </div>
        <div class="so-publico">
          <label class="campo"><span>${esc(f.email)}</span><input name="email" type="email" maxlength="254" autocomplete="email" inputmode="email">
            <small class="ajuda">${esc(f.emailAjuda)}</small></label>
        </div>
        <details class="chat-mais"><summary>${esc(f.opcionalTitulo)}</summary>
          <label class="campo"><span>${esc(f.tema)}</span><select name="tema"><option value="conversar">${esc(f.naoInformar)}</option>${opcoes(t.temasForm)}</select></label>
          <label class="campo"><span>${esc(f.apelido)}</span><input name="apelido" maxlength="40" autocomplete="nickname"></label>
          <div class="so-publico">
            <label class="campo"><span>${esc(f.faixa)}</span><select name="faixa_etaria"><option value="">${esc(f.naoInformar)}</option>${opcoes(t.faixas)}</select></label>
            <label class="campo"><span>${esc(f.provincia)}</span><select name="provincia"><option value="">${esc(f.naoInformar)}</option>${t.provincias.map((p) => `<option>${esc(p)}</option>`).join("")}</select></label>
          </div>
        </details>
        <label class="check"><input type="checkbox" name="consentimento" required> <span>${f.consentimento.replace("{priv}", t.base + "privacidade/")}</span></label>
        <p class="ajuda">${esc(f.chatSalvo)}</p>
        <div id="help-turnstile" class="turnstile so-publico"></div>
        <button class="btn btn-escuro btn-largo" type="submit" disabled>${esc(f.enviar)}</button>
      </div>
      <p id="form-erro" class="erro" role="alert" hidden></p>
      <div class="chat-barra">
        <textarea name="texto" rows="1" maxlength="3800" aria-label="${esc(f.mensagem)}" placeholder="${esc(f.chatEscreva)}"></textarea>
        <button id="chat-continuar" class="chat-enviar" type="button" aria-label="${esc(f.enviar)}" disabled>➤</button>
      </div>
    </form>
  </div>

  <div id="conversa" class="chat-area" hidden></div>
</section>
` + rodape(lang);
}

function acompanhar(lang) {
  const t = T[lang], A = t.acompanhar, f = F[lang];
  return cabeca(lang, "acompanhar", { title: A.title, description: A.description }) + "\n" + topo(lang, "acompanhar") + `
<section class="pagina">
  <div class="pagina-in">
    <h1>${esc(A.h1)}</h1>
    <noscript><p class="aviso">${esc(f.semJs)}</p></noscript>
    ${urgente(lang)}
    ${loginBox(lang)}
    <div id="conversa" class="conversa" hidden></div>
    <div id="lista-membro" class="cartao" hidden><h2>${esc(f.meusCasos)}</h2><ul class="casos"></ul></div>
    <div id="lista-salvos" class="cartao" hidden><h2>${esc(f.salvos)}</h2><ul class="casos"></ul></div>
    <form id="form-abrir" class="form cartao" method="post" novalidate>
      <h2>${esc(f.ou)}</h2>
      <label class="campo"><span>${esc(f.protocolo)}</span><input name="protocolo" placeholder="HELP-XXXXXX" autocapitalize="characters" autocomplete="off" required></label>
      <label class="campo"><span>${esc(f.chave)}</span><input name="chave" autocomplete="off" spellcheck="false" required></label>
      <p id="abrir-erro" class="erro" role="alert" hidden></p>
      <button class="btn btn-escuro btn-largo" type="submit" disabled>${esc(f.abrir)}</button>
    </form>
  </div>
</section>
` + rodape(lang);
}

function privacidade(lang) {
  const t = T[lang], P = t.privacidade;
  return cabeca(lang, "privacidade", { title: P.title, description: P.description }) + "\n" + topo(lang, "privacidade") + `
<section class="pagina">
  <div class="pagina-in texto-longo">
    <h1>${esc(P.h1)}</h1>
    <p class="intro">${esc(P.atualizado)}</p>
    ${P.secoes.map(([h, itens]) => `<h2>${esc(h)}</h2><ul>${itens.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`).join("\n    ")}
  </div>
</section>
` + rodape(lang);
}

function gravar(rel, conteudo) {
  const p = join(RAIZ, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, conteudo);
  console.log("ok", rel);
}

// Molde das páginas de mensagens: mesmo cabeçalho e rodapé, preenchidos no servidor (api/help-mensagens.js).
const molde = cabeca("ja", "mensagens", { title: "{{TITULO}}", description: "{{DESCRICAO}}" })
  .replace(/<link rel="alternate"[^>]*>\s*/g, "")
  .replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="{{URL}}">\n  {{ROBOTS}}')
  .replace(/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="{{URL}}">')
  .replace("</head>", "{{JSONLD}}\n</head>") + "\n" + topo("ja", "mensagens") +
  `\n<section class="pagina">\n  <div class="pagina-in">\n{{CORPO}}\n    ${urgente("ja")}\n  </div>\n</section>\n` + rodape("ja");
gravar("api/_help-molde.js", `// Gerado por scripts/help/gerar-help.mjs — não editar à mão.\nexport const MOLDE = ${JSON.stringify(molde)};\n`);

// Tela privada de escrita (fora do Google).
gravar("help/escrever/index.html", cabeca("pt", "escrever", { title: "Escrever | HELP", description: "Área de quem cuida do HELP.", indexar: false })
  .replace(/<link rel="canonical"[^>]*>\s*/, "") + `
<body>
<main class="pagina">
  <div class="pagina-in">
    <h1>Escrever uma mensagem</h1>
    <p id="aviso" class="aviso" role="status" hidden></p>
    <section id="entrar" hidden>
      <form id="form-entrar" class="form cartao" method="post">
        <label class="campo"><span>E-mail da conta Nacional</span><input name="email" type="email" autocomplete="username" required></label>
        <label class="campo"><span>Senha</span><input name="senha" type="password" autocomplete="current-password" required></label>
        <button class="btn btn-escuro btn-largo" type="submit">Entrar</button>
      </form>
    </section>
    <section id="editor" hidden>
      <form id="form-texto" class="form cartao" method="post">
        <label class="campo"><span>Idioma do texto</span><select name="idioma"><option value="ja">日本語</option><option value="pt">Português</option><option value="en">English</option></select></label>
        <label class="campo"><span>Título</span><input name="titulo" maxlength="120" required></label>
        <label class="campo"><span>Texto</span><textarea name="texto" rows="12" maxlength="8000" required></textarea>
          <small class="ajuda">Deixe uma linha em branco entre os parágrafos. Não cite método, local ou caso de suicídio, e não conte nada que identifique alguém que pediu ajuda.</small></label>
        <button class="btn btn-escuro btn-largo" type="submit">Publicar</button>
        <button id="rascunho" class="btn btn-secundario btn-largo" type="button">Salvar rascunho</button>
        <button id="tirar" class="btn btn-secundario btn-largo" type="button" hidden>Tirar do site</button>
      </form>
      <p><a id="postar-x" class="btn btn-principal btn-largo" target="_blank" rel="noopener" hidden>Postar no X</a></p>
      <p><a id="ver" hidden>Ver a página publicada</a></p>
      <p><button id="novo" class="btn btn-secundario btn-largo" type="button">Escrever outro</button></p>
      <h2>Seus textos</h2>
      <div id="lista" class="menu"></div>
    </section>
  </div>
</main>
<script type="module" src="/help/assets/escrever.js?v=${VERSAO}"></script>
</body>
</html>
`);

for (const lang of LINGUAS) {
  const pasta = lang === "ja" ? "help" : `help/${lang}`;
  gravar(`${pasta}/index.html`, landing(lang));
  gravar(`${pasta}/consulta/index.html`, consulta(lang));
  gravar(`${pasta}/acompanhar/index.html`, acompanhar(lang));
  gravar(`${pasta}/privacidade/index.html`, privacidade(lang));
}

// Sitemap: início do FJU Connect + páginas indexáveis do HELP (acompanhar fica de fora: é pessoal).
const hoje = "2026-12-25";
const paginas = ["", "consulta", "privacidade"];
const entradas = [`  <url><loc>${DOMINIO}/</loc><lastmod>${hoje}</lastmod></url>`];
for (const p of paginas) {
  const alt = LINGUAS.map((l) => `    <xhtml:link rel="alternate" hreflang="${T[l].htmlLang}" href="${url(l, p)}"/>`).join("\n") +
    `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${url("ja", p)}"/>`;
  for (const l of LINGUAS) entradas.push(`  <url><loc>${url(l, p)}</loc><lastmod>${hoje}</lastmod>\n${alt}\n  </url>`);
}
entradas.push(`  <url><loc>${DOMINIO}/help/mensagens/</loc></url>`);
gravar("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entradas.join("\n")}
</urlset>
`);
