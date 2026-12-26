# 0097 — Malhas antigas do acervo (1988–1990 com a de 1991) e zonas de outro ano

## Contexto
O Matheus pediu que os anos antigos usem a malha da época, tirada do acervo (SVG e SHP em
`Acervo de Mapas - Governador/Malhas/`), e que os mapas por zona eleitoral fiquem completos, mesmo que com limites de
outro ano.

Inventário antes desta mudança (municípios do resultado × polígonos da malha que o site carrega, todos os cargos):
- 1835 (1872), 1947 (1940), 1945–1954 (1950), 1955 (1955), 1958–1965 (1960), 1966–1970 (1970), 1974–1978 (1975),
  1982 (1980) e 1986 (1985) já tinham a malha histórica (`scripts/malha-historica.mjs`, `data/malhas-historicas/anos.json`):
  todo código do resultado cai num polígono (só 2: SE 1962 `2807709` e PI 1986 `2200251`, que não existiam na época).
  Os polígonos cinza que sobram são municípios sem dado na fonte (ex.: metade do PI no 2º turno de 1990), não falta de malha.
- 1884–1930: só há resultado por estado (`soEstados`); a malha estadual já é a da época (ADR das malhas estaduais, #9).
  Malha municipal nesses anos não teria o que pintar.
- **1988, 1989 e 1990 ainda usavam a malha do IBGE 2025** com fusões (`scripts/malha-ano.mjs`), com as "Áreas
  Operacionais" das lagoas do RS em cinza.

## Decisão
- 1988, 1989 e 1990 passam para a **malha municipal de 1991 do acervo** (`05_malha_municipal_1991.zip`, IBGE): é a mais
  próxima que existe (a de 1985 do IBGE não cobre os ~500 municípios criados de 1985 a 1989, que têm resultado).
  `anos.json`: 1988–1990 → `BR1991`.
- `scripts/extrair/malha-municipal-acervo.py` lê também o SHP de 1991 (código em `BR91POLY_I`, nome em `NOMEMUNICP`, em
  maiúsculas: vira o nome de hoje quando é o mesmo, senão o da época com iniciais maiúsculas; corrige Itapipoca, que vem
  com o código trocado, 2306045 → 2306405). O TO (17) fica à parte e o `malha-historica.mjs` o junta a GO antes de 1988.
- `scripts/malha-historica.mjs`:
  - malha **posterior** à eleição (1991 para 1988–1990): todo município dela existia, menos os criados depois da eleição
    pela genealogia de `scripts/lib/fusoes.mjs`, que voltam para a origem (ex.: os 19 municípios do TO instalados em 1989
    em 1988; Quissamã em Macaé em 1990). Os sem dado ficam no mapa, sem cor.
  - as malhas do acervo posteriores à eleição não entram como alternativa de outros anos (1991 não vale para 1986).
  - cargo só com o arquivo do Brasil (Presidente 1989) também conta como "município com dado" na escolha da malha.
- Rodapé do mapa e do painel: "IBGE 1991 (histórica, municípios da época)" em 1988–1990.
- A malha de 1958 continua a de 1960 (pedido anterior do autor, `scripts/extrair/malha-1960-em-1958.py`), não a de 1955.
- Os SVG do acervo (1872–1965) não foram usados: os anos que eles cobrem já têm malha histórica do IBGE/acervo, e a
  República Velha só tem resultado por estado.

### Zonas
- Resultado por zona (`public/data/{ano}/{cargo}/{t}/zonas*/`) só existe de 1994 em diante; todo arquivo tem desenho.
  De 1998 a 2022 o desenho é do próprio ano (locais de votação; 1998: seções de 1998 nos locais de 2002, ADR 0094; 2022:
  `ZMBRA_2022`). Só **1994** usa limites de outro ano: refeito a partir do desenho de 1998 atual
  (`node scripts/zonas-de-outro-ano.mjs --ano 1994 --de 1998` + `simplificar-topo.mjs --tol 0.0006`), que agora é o das
  seções de 1998, não mais o de 2002: cidades com resultado e sem zona desenhada caem de 281 para 253 (entram com o
  contorno do município, ADR 0073) e os votos em zona sem área, de 1,85 para 1,70 milhão (de 47 milhões).
- `anos.ts` ganhou `zonasDe` (1994: limites de 1998; 1998: locais de 1998 nos endereços de 2002), mostrado no rodapé do
  mapa por zonas, e o texto de cargos de 1994 diz que as zonas do Presidente usam os limites de 1998.
- Anos antigos com resultado por zona (MG 1947/1950/1955, PE 1947–1962, SC 1947 etc.) já são mapas por zona: cada zona
  está no município-sede e os municípios da zona pintam juntos ("z" da malha, `juntos` do cargo,
  `data/malhas-historicas/agrupar/`). Uma visão "Zonas" à parte daria o mesmo desenho sem as divisas internas, e o
  número da zona não foi guardado nos dados; ficou de fora.

## Consequências
- 7 arquivos novos no Worker de dados (`public/geo/1988/estados.json` e `uf/am.json`, `uf/df.json` de 1988, 1989 e
  1990), que agora tem 19.007 arquivos (limite de 20 mil): não precisou juntar malhas nem mudar de Worker.
- A malha de 1990 caiu de 22 MB para 4,4 MB (a grade de 1991 é de ~90 m, como as outras históricas).
- Os polígonos de 1988–1990 não têm mais `rgi`/`rgint` (como 1945–1986); o filtro de regiões usa `/geo/regioes.json`.
- Para refazer: `python3 scripts/extrair/malha-municipal-acervo.py --zip ".../05_malha_municipal_1991.zip"` (e os de 1872,
  1940; `scripts/malha-1955.py` para 1955, que o `malha-historica.mjs` precisa ler), depois, para cada ano,
  `node scripts/malha-historica.mjs --ano A && python3 scripts/estados-malha.py --ano A && python3 scripts/juntos.py --ano A && node scripts/pintam.mjs --ano A`.
