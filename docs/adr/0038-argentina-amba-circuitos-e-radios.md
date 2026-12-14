# 0038 — Argentina: Grande Buenos Aires por circuito eleitoral e por radio censal

## Contexto
O pedido foi ver a Argentina "por local de votação/mesa", como o atlas AMBA 2003 do 257arg
(azha2005.github.io/257arg). A Argentina não publica a tabela mesa → escola antes de 2025, então nenhum atlas tem o
voto observado por escola nos anos presidenciais. O 257arg (CC BY 4.0) publica, para o AMBA (Capital + 40 partidos):
- o resultado oficial por **circuito eleitoral** (DINE; PolAr até 2009), com o desenho dos circuitos;
- uma **estimativa por radio censal** (2001, 2010, 2022): os votos de cada circuito repartidos entre as escolas de
  referência e delas entre os radios ao redor (1/d²).

## Decisão
- Dois níveis novos no explorador da Argentina, só para o AMBA: **Circuitos (AMBA)** (dado oficial somado) e
  **Radios (AMBA)** (estimativa), nas eleições 2003 (só radios), 2007, 2011, 2015 (1º e 2º turno), 2019 e 2023
  (1º turno, 2º turno e PASO, com a soma por agrupação).
- `scripts/argentina/amba.py` lê os `dataset_*.json` (votos por unidade) e os `atlas_*.html` (desenho em SVG) do
  257arg e desfaz a projeção do atlas (equiretangular: x = (lon − LON0)·cos 34,7°·S + X0, y = (LAT1 − lat)·S + Y0);
  `scripts/argentina/amba-malha.mjs` faz a topologia. Saídas: `public/geo/ar/amba-{eleição}.json` e
  `public/data/ar/amba/{eleição}.json` (linhas no formato de `/data/ar/presidente`, mesmos índices de candidato).
- O painel e a dica avisam que o radio é estimativa, não resultado observado. Créditos: radios censais de Rodríguez
  (CEUR-CONICET, CC BY 2.5 AR), 257arg, DINE, PolAr (Andy Tow).

## Consequências
- A soma dos radios por partido reproduz a fonte; um radio isolado é modelo. Circuitos sem desenho na cartografia
  ficam fora do mapa (os votos seguem nos totais por departamento).
- 2007: as listas sem candidato próprio no atlas foram ligadas aos candidatos pelo partido (MST, PO, PTS-MAS, FRAL,
  MIJD, PPR); as demais vão a "Outros".
