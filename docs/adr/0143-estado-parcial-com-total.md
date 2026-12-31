# 0143. Estado com mapa parcial: painel e slide pelo total do estado

Data: 2026-12-31

## Contexto

Presidente em anos antigos (1945, por exemplo): o estado sem arquivo próprio (Rio de Janeiro) mostra o mapa do
br.json, às vezes só com o vencedor por município (mapa parcial, ADR 0121/0131). O painel somava esses municípios e
dava 0 votos para todos, e o slide saía sem candidatos.

## Decisão

Quando o estado vem do br.json (ou do resumo de 1950–1960) no Presidente/Vice, o Explorador carrega o estados.json do
ano e usa o resultado daquele estado (votos de cada candidato, da Wikipédia, do acervo ou do TSE) para o painel, o
slide e o mapa da Wikipédia. O mapa continua o parcial, com as vitórias por município ligadas aos candidatos pelo id.
Município sem dado continua sem dado.
