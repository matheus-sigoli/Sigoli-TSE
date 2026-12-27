# 0110 — 1994 por zona, local de votação e bairro (DataCross)

## Contexto
O TSE não tem as seções de 1994 de todos os estados (ADR 0097). O DataCross (@datacross_br, @mroctoz) liga as seções
de 1994 aos locais de 1998 onde elas continuaram iguais (16 estados, Presidente) e traz a Grande São Paulo (CEM/USP)
e Santa Catarina (TRE-SC) em todos os cargos majoritários.

## Decisão
- `scripts/datacross-1994-zonas.py`: Governador e Senador por zona onde há cidade dividida (Grande São Paulo e SC),
  no desenho de zonas de 1994 que o site já tem. Cidade sem resultado por zona no cargo entra inteira (`ibge-0`), e
  `completarZonas` tira o desenho das zonas dela.
- `scripts/datacross-locais.py 1994`: cada local do DataCross vai para o local de 1998 do site (mesma cidade e zona,
  nome mais parecido ou o mais próximo até 150 m); sem par, entra com o ponto do DataCross e o bairro do vizinho de
  1998. Município criado depois de 1994 volta para a origem (`scripts/lib/fusoes.mjs`). Só entra a cidade cujos
  locais somam de 50% a 102% dos votos válidos do município. Bairros = soma dos locais. Áreas:
  `node scripts/areas-ano.mjs --ano 1994` (Atlas 2026).
- `temLocais(ano, cargo, uf, ibge)` passa a olhar a lista de cidades com locais (`zonas-datacross.json`, «locais»).
- A fonte não traz eleitorado nem comparecimento por local: o comparecimento é a soma dos votos.
