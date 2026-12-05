"""Teste de segurança dos sites no ar (www.fju.jp e admin.fju.jp).

Não altera nada: só faz leituras, tentativas que devem ser recusadas e
tentativas de login com um e-mail inexistente para conferir o limite de tentativas.
Uso: python tests/seguranca/verificar_no_ar.py [--sem-limite-login]
"""
import json, re, sys, time, uuid, urllib.request, urllib.error

SUPABASE = "https://hmacroktklgwkofxsygv.supabase.co"
CHAVE_PUBLICA = "sb_publishable_mdkfafhpqtthwzU8Hf7u9A_rErx3MFJ"  # chave pública (anon), já está no site
SITES = ["https://www.fju.jp", "https://admin.fju.jp"]
resultados = []

class SemRedirecionar(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None
abrir_sem_redirecionar = urllib.request.build_opener(SemRedirecionar)

def pedir(url, metodo="GET", corpo=None, cabecalhos=None, seguir=True):
    req = urllib.request.Request(url, data=corpo, method=metodo, headers=cabecalhos or {})
    req.add_header("User-Agent", "FJU-teste-seguranca")
    try:
        r = (urllib.request.urlopen if seguir else abrir_sem_redirecionar.open)(req, timeout=20)
        return r.status, dict(r.headers), r.read()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read()

def checar(nome, ok, detalhe=""):
    resultados.append((ok, nome, detalhe))
    print(("PASSOU " if ok else "FALHOU ") + nome + (f" — {detalhe}" if detalhe else ""))

def h(cab, nome):
    return next((v for k, v in cab.items() if k.lower() == nome.lower()), "")

# 1. HTTPS e cabeçalhos de segurança
for site in SITES:
    st, cab, _ = pedir(site + "/")
    checar(f"{site} abre", st == 200, str(st))
    csp = h(cab, "Content-Security-Policy")
    checar(f"{site} Content-Security-Policy", "frame-ancestors" in csp and "object-src 'none'" in csp, csp[:60])
    checar(f"{site} Strict-Transport-Security", "max-age=" in h(cab, "Strict-Transport-Security"))
    checar(f"{site} X-Content-Type-Options", h(cab, "X-Content-Type-Options").lower() == "nosniff")
    checar(f"{site} Referrer-Policy", bool(h(cab, "Referrer-Policy")))
    checar(f"{site} proteção contra clickjacking", h(cab, "X-Frame-Options").upper() in ("DENY", "SAMEORIGIN"))
    st, cab, _ = pedir(site.replace("https://", "http://") + "/", seguir=False)
    checar(f"{site} HTTP redireciona para HTTPS", st in (301, 302, 307, 308) and h(cab, "Location").startswith("https://"), f"{st} {h(cab,'Location')}")

# 2. Arquivos internos não podem ser baixados
internos = {
    "https://www.fju.jp": ["/painel-interno/schema.sql", "/supabase/20261021_fju_listar_polos_cadastro.sql", "/tests/seguranca/verificar_no_ar.py", "/scripts/sync_instagram.py", "/.git/config", "/.env", "/.github/workflows/seguranca-no-ar.yml"],
    "https://admin.fju.jp": ["/sql/save-rank-with-complements.sql", "/supabase/cards-coordenadores.sql", "/tests/fonte-painel.mjs", "/package.json", "/.git/config", "/.env", "/tools/teste-de-tela/telas.py"],
}
for site, caminhos in internos.items():
    for c in caminhos:
        st, cab, corpo = pedir(site + c, seguir=False)
        vazou = st == 200 and not corpo.lstrip().lower().startswith(b"<!doctype html")
        checar(f"{site}{c} protegido", not vazou, str(st))

# 3. Nenhuma chave secreta no código enviado ao navegador
padrao_secreto = re.compile(rb"sb_secret_[A-Za-z0-9_-]{10,}|service_role|-----BEGIN [A-Z ]*PRIVATE KEY")
for site in SITES:
    st, _, html = pedir(site + "/")
    arquivos = set(re.findall(rb'(?:src|href)="(\./[^"?#]+\.(?:js|css))', html))
    vazou = bool(padrao_secreto.search(html))
    for a in arquivos:
        _, _, corpo = pedir(site + "/" + a.decode()[2:])
        if padrao_secreto.search(corpo):
            vazou = True
    checar(f"{site} sem chave secreta no código público ({len(arquivos)+1} arquivos)", not vazou)

# 4. API: visitante sem login não lê nem altera dados privados
api = {"apikey": CHAVE_PUBLICA, "Authorization": "Bearer " + CHAVE_PUBLICA, "Content-Type": "application/json"}
for tabela in ["fju_jovens", "fju_perfis", "fju_inscricoes_jovens", "fju_vinculos_conta_jovem", "fju_relatorios_semanais", "fju_fichas_complementos", "fju_pontos_solicitacoes", "fju_visualizadores"]:
    st, _, corpo = pedir(f"{SUPABASE}/rest/v1/{tabela}?select=*&limit=1", cabecalhos=api)
    vazou = st == 200 and corpo.strip() not in (b"[]",)
    checar(f"visitante não lê {tabela}", not vazou, str(st))
st, _, _ = pedir(f"{SUPABASE}/rest/v1/fju_jovens?id=eq.00000000-0000-0000-0000-000000000000", "PATCH", json.dumps({"telefone": "x"}).encode(), api)
checar("visitante não altera fichas", st in (401, 403, 404), str(st))
st, _, _ = pedir(f"{SUPABASE}/rest/v1/fju_perfis", "POST", json.dumps({"usuario_id": str(uuid.uuid4()), "papel": "nacional", "ativo": True}).encode(), api)
checar("visitante não cria perfil de administrador", st in (401, 403), str(st))
for rpc in ["fju_visao_fichas", "fju_contas_paradas", "fju_completude_fichas"]:
    st, _, _ = pedir(f"{SUPABASE}/rest/v1/rpc/{rpc}", "POST", b"{}", api)
    checar(f"visitante não executa {rpc}", st in (401, 403, 404) or st >= 400, str(st))
st, _, _ = pedir(f"{SUPABASE}/storage/v1/object/fju-fotos/00000000-0000-0000-0000-000000000000/perfil.jpg", cabecalhos=api)
checar("foto privada não abre sem login", st != 200, str(st))
st, _, corpo = pedir(f"{SUPABASE}/storage/v1/object/list/fju-fotos", "POST", json.dumps({"prefix": "", "limit": 5}).encode(), api)
checar("visitante não lista fotos das fichas", not (st == 200 and corpo.strip() not in (b"[]",)), str(st))

# 4b. Fotos do ranking só com login; endereço antigo do GitHub Pages fora das origens; funções internas fechadas
st, _, _ = pedir(f"{SUPABASE}/functions/v1/fju-ranking-fotos", "POST", json.dumps({"periodo": "semanal", "inicio": "2026-11-30"}).encode(), {"apikey": CHAVE_PUBLICA, "Content-Type": "application/json", "Origin": "https://www.fju.jp"})
checar("fotos do ranking exigem login", st == 401, str(st))
st, _, _ = pedir(f"{SUPABASE}/functions/v1/fju-admin-handoff", "OPTIONS", None, {"Origin": "https://fjujapan.github.io", "Access-Control-Request-Method": "POST"})
checar("entrada no painel recusa a origem antiga fjujapan.github.io", st == 403, str(st))
for rpc in ["fju_eh_nacional", "fju_sou_pastor", "fju_acessa_polo", "fju_ler_meus_complementos"]:
    st, _, _ = pedir(f"{SUPABASE}/rest/v1/rpc/{rpc}", "POST", b"{}", api)
    checar(f"visitante não executa função interna {rpc}", st in (401, 403, 404), str(st))

# 5. Limite de tentativas de login (e-mail inexistente, senha errada)
if "--sem-limite-login" not in sys.argv:
    email = f"teste-limite-{uuid.uuid4().hex[:10]}@example.invalid"
    bloqueou = None
    for i in range(1, 46):
        st, _, _ = pedir(f"{SUPABASE}/auth/v1/token?grant_type=password", "POST", json.dumps({"email": email, "password": "errada-" + str(i)}).encode(), {"apikey": CHAVE_PUBLICA, "Content-Type": "application/json"})
        if st == 429:
            bloqueou = i
            break
    checar("login bloqueia tentativas repetidas", bloqueou is not None, f"bloqueou na tentativa {bloqueou}" if bloqueou else "45 tentativas sem bloqueio")

falhas = [r for r in resultados if not r[0]]
print(f"\n{len(resultados) - len(falhas)} passaram, {len(falhas)} falharam")
sys.exit(1 if falhas else 0)
