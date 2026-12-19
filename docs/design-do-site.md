# Design do site — onde mexer para a mudança aparecer de verdade

Leia isto antes de mudar cores, fundos ou botões do site (vale para pessoas e para IAs como ChatGPT/Claude).

## Por que uma mudança de CSS pode "não mudar nada"

O visual do site tem **três camadas**, nesta ordem. A última sempre vence:

1. **Estilos antigos** dentro do próprio HTML (`<style>` no `index.html` etc.).
2. **Tema neon** — aplicado por cima de tudo:
   - `fju-neon-base.css` + `fju-neon-auto.js`: o script olha a cor de cada elemento depois que a página abre
     e coloca classes `n-sec`, `n-nv`, `n-bar`, `n-btn`… Essas classes têm `!important` e apagam
     fundos e cores definidos antes (ex.: `.hero` ficava transparente).
   - `fju-tema-neon.css`: carregado **no fim do `<body>`**, com seletores `html body …` e `!important`.
3. **Identidade da página** (ex.: `assets/fju-home-redesign.css` na home) — tem que vir por último.

Um arquivo CSS novo colocado no `<head>` (antes do tema neon) **perde para o tema neon** e não muda nada na tela.
Foi o que aconteceu no PR #522.

## Regras

1. Link do CSS de identidade **depois** de `fju-tema-neon.css` (no fim do `<body>`), não no `<head>`.
2. Seletores começando com `html.fju-neon body …` e com `!important` (vence `html.fju-neon .n-sec` e `html body .x`).
3. Para mudar a paleta inteira, troque as variáveis `--n-bg`, `--n-card`, `--n-line`, `--n-blue`, `--n-purple`,
   `--n-red`, `--n-grad`… (o tema neon usa todas). O cabeçalho usa `--fju-header-bg`.
4. Sempre que mudar um CSS, **aumente o `?v=`** no link (ex.: `?v=20261219`) para o navegador não usar a cópia antiga.
5. Edite o HTML com cuidado: nada de `\n` escrito como texto (aparece na tela).
6. Antes do merge, **compare uma captura de tela antes/depois**. Se as duas forem iguais, a mudança não pegou.
