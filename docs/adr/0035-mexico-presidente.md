# 0035 — México: eleição presidencial por estado, município e seção eleitoral (1994–2024)

## Contexto
O Matheus pediu os resultados do México para Presidente, em todos os anos possíveis, com o portal do INE como referência.

## Decisão
- **Eleições**: 1994, 2000, 2006, 2012, 2018 e 2024 (antes de 1994 não há resultado por casilla publicado).
- **Rotas**: `/mexico/{ano}`; recorte em parâmetros (`?estado=jalisco`, `?nivel=municipios|secoes`, `?sel=`, `?foco=`,
  `?fv=1`).
- **Dados** (`scripts/mexico/montar.py`): os cómputos distritais por casilla do INE/IFE reunidos por Eric Magar (ITAM)
  em emagar/elecRetrns (`datosBrutos/result-casillas-fed`), e os cómputos de 2024 do INE. Os votos de coligação
  (partidos e combinações marcadas juntas) somam no candidato. Seção → município pela cartografia de 2006 e, nas seções
  novas, pelas colunas do próprio arquivo. `/data/mx/presidente/{ano}.json` (país, estados e municípios) e
  `/data/mx/secoes/{EE}.json` (todas as eleições por seção de um estado).
- **Malha** (`scripts/mexico/malha.mjs`): seções e municípios da cartografia eleitoral do IFE de 2006 (emagar/mxDistritos),
  de UTM para lon/lat; `/geo/mx/mexico.json` (municípios e estados) e `/geo/mx/{EE}.json` (seções e municípios).
- **Explorador** (`ExploradorMexico.tsx`): país por estado ou município; estado por município ou seção; % sobre a
  votação total (com nulos), como nos cómputos do INE.

## Consequências
- Seções criadas depois de 2006 não aparecem no mapa de seções (≈0,8% dos votos em 2018 e ≈8% em 2024), mas contam no
  município e no estado.
- Os totais batem com os oficiais (2018 López Obrador 30.113.483; 2024 Sheinbaum 35.924.519); em 1994 o total de
  Zedillo fica 1% acima do oficial (diferença do arquivo por casilla em relação ao cômputo final).
- 1994 e 2000 não trazem a lista nominal: sem participação.
