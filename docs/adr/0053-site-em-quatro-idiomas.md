# 0053 — Site em português, inglês, espanhol e francês

## Contexto
O Matheus pediu para ver o site em português, inglês, espanhol e francês. O texto da interface está espalhado por
uns 40 componentes e arquivos de país (cerca de 1.800 textos), escrito direto em português.

## Decisão
- A página continua escrita em português e é traduzida no navegador, por dicionário: `src/components/Tradutor.tsx`
  troca o texto de cada nó (e `placeholder`, `title`, `aria-label`, `alt`) e segue as mudanças do React com um
  `MutationObserver`. Voltar a «PT» devolve o texto original de cada nó.
- Dicionário: `i18n/traducoes.tsv` (pt, en, es, fr), editável à mão; `node scripts/i18n.mjs` monta
  `public/i18n/{en,es,fr}.json`, baixado só quando o idioma não é o português.
  - linhas com `{0}`, `{1}`… são padrões; o que entra no lugar também é traduzido;
  - frases juntadas no código («A · B», «Frase. Outra.») são traduzidas parte por parte;
  - datas («4 e 25 de outubro») e números (1.234,5 → 1,234.5 em inglês) são convertidos;
  - `i18n/glossario.tsv`: frases trocadas uma a uma nas listas de cargos e estados dos anos antigos do Brasil.
- Nomes de lugares, partidos e candidatos ficam como estão (salvo os estados dos EUA, que o site escreve em português).
- Escolha: botões PT · EN · ES · FR acima das bandeiras dos países, nos mapas, e no topo da página inicial;
  fica salva no navegador (`sigoli:idioma`); `?lang=en` na URL também escolhe.
- `window.__sigoliFaltam` lista os textos que ficaram sem tradução; as capturas de tela gravam essa lista.

## Consequências
- Texto novo no site aparece em português nos outros idiomas até ganhar uma linha no `traducoes.tsv`.
- As metatags (título e descrição para buscadores) continuam em português.
