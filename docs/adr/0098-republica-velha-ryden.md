# 0098 — República Velha (1889–1930) pelas planilhas de Ryden_BR

## Contexto
O Matheus trouxe as planilhas da República Velha compiladas por Ryden_BR: «Dados República velha detalhados» (Presidente e Vice
por estado, 1891–1930) e «Eleições estaduais conhecidas Republica Velha» (Governador/Presidente de estado, Vice e Senador de cada
estado, com data e votos), que liga (hiperlink) planilhas com a apuração por município de várias eleições. O site só tinha o
Presidente e o Vice por estado (1894–1930).

## Decisão
- **Por município** (`scripts/extrair/ryden-republica-velha.py`, cópia das planilhas em `data/tre/fontes/ryden/`):
  `data/tre/{ano}/{uf}-ryden.csv` → `tre.py`. Município da época → código do IBGE da sede, pelo nome, na malha municipal do acervo
  da época (1900 até 1904, 1911 de 1905 a 1915, 1920 depois; `malha-municipal-acervo.py`, agora também com a de 1911, que usa
  GEOCODIGO/NOMEMUNI), com a grafia antiga normalizada e apelidos; o que casou de outro jeito e o que não casou fica em
  `{uf}-ryden.nomes-antigos.csv`. Município que não está na malha da época soma no polígono da época onde fica (`dobrar-malha.py`,
  que agora usa a malha de hoje quando a do IBGE de 1985 não está na máquina). Os números entram como estão; o que não fecha
  (candidatos × total do município, soma × «Total:», soma × total do estado) vai para `{uf}-ryden.notas.csv` e
  `data/pesquisa/ryden-divergencias.md`.
- **Totais dos estados** (`scripts/extrair/ryden-estaduais.py --oficial`): `data/oficial/{ano}.csv`, pipeline do ADR 0087/0095.
  Vice = o único ou o 1º Vice (2º e 3º ficam só em `data/pesquisa/ryden-estaduais-1889-1930.csv`); chapa de três vices numa cédula
  (RJ, ES, GO, CE): eleitos os que chegam à metade do mais votado. Fora: eleição indireta, apuração anulada, voto ilegível,
  suplementar no mesmo ano e as apurações paralelas não reconhecidas (fica a de quem tomou posse).
- Anos novos (eleições estaduais sem eleição federal), 1892–1929; os anos do Presidente ganham Governador, Vice e Senador e deixam de
  ser `soEstados` (cargo estadual abre a página da UF). Tudo refeito por `scripts/republica-velha.sh`.
- **Páginas**: na República Velha só há página de UF onde o cargo tem arquivo no ano (`src/lib/republica-velha-paginas.json`,
  `scripts/republica-velha-paginas.py`, `temPaginaUf`); trocar de ano, cargo ou UF para um estado sem eleição leva ao Brasil.
  São ~450 páginas a mais no Worker do site (limite de 20 mil arquivos, ADR 0080).
- **Dados**: `/data/{1889–1930}` e `/geo/{1889–1930}` saem do Worker de dados e vão para o Worker municipal de 2012
  (`dados.ts`, `build:dados`, `build:municipal-2012`), como 1998 (ADR 0094): ~730 arquivos. Malha da UF só nas UFs com resultado
  por município (`malha-historica.mjs`).
- A fonte de cada arquivo credita Ryden_BR (também a do Presidente/Vice por estado, que é a mesma compilação).

## Limites
- Minas 1894 (distritos, «em andamento») e 1930 («NÃO UTILIZAR ainda», a planilha avisa), Pernambuco 1911 (só as apurações da
  oposição e do governo por município) e os governadores de Pernambuco 1919–1930 (por distrito eleitoral): só o total do estado.
- Alagoas 1918 e Piauí 1912: o total oficial anulou candidatos impugnados que estão na apuração por município: fica a soma dos
  municípios.
- 1891 (indireta, pelo Congresso), o Vice suplementar de 1922 e a apuração oposicionista de 1910 não entraram.
- As malhas do acervo (`data/malhas-historicas/BR*/`) ficam fora do Git: para refazer, rodar `malha-municipal-acervo.py` com os .zip.

## Atualização (30/12/2026): malha do ano em todos os anos com resultado por município
`data/malhas-historicas/anos.json` passa a cobrir todos os anos de 1889 a 1930 (até 1905 a malha de 1900, até 1915 a
de 1911, até 1928 a de 1920 e 1929–1930 a de 1933, do acervo). Antes, 1926, 1927 e 1930 e vários estados de anos que já
tinham malha (ex.: 1922 na BA, CE, AM, PR, RJ e SP) apareciam na malha atual: os votos foram somados nos municípios da
época (`dobrar-malha.py`) e as malhas do ano refeitas (`malha-historica.mjs`). As legendas da malha seguem o ano.
RN 1930 (Presidente e Vice) por município: recorte de jornal «RN 1930» do acervo (`data/tre/1930/rn-*-acervo.csv`);
somas 17.516 × 470 e 17.519 × 469, as do recorte (o total do estado continua o do Congresso).
