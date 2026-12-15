# 0043 — Uruguai

## Contexto
Pedido: o mapa do Uruguai com todos os mapas possíveis, a partir dos dados abertos da Corte Electoral e da Wikipedia.

## Decisão
- País novo no explorador simples (como Chile e Peru): departamentos (n1) e **séries eleitorais** (n3).
- 2014, 2019 e 2024 (1º turno e balotaje): dados abertos da Corte Electoral por Comissão Receptora de Votos (CRV),
  somados na série de cada CRV (`scripts/uruguai/montar.py`). No 1º turno, votos do lema = folhas + voto só ao lema.
- Desenho: camada "Series Electorales" da Corte Electoral (IDE Uruguay, dez/2024). A camada junta séries contíguas num
  polígono; `scripts/uruguai/series.py` casa cada série com o polígono dela (pela CRV compartilhada ou pelo polígono de nome
  imediatamente anterior no departamento) e `scripts/uruguai/malha.mjs` dissolve os grupos e os departamentos.
- 1984, 1989, 1999, 2004 e 2009: tabelas por departamento da Wikipedia. Em 1999, 2004 e 2009 (1º turno) só há os três
  primeiros; o site mostra só eles, com aviso.

## Consequências
- Séries "?ZZ" (sem lugar fixo) ficam só no total do departamento: 1,3–1,5% dos votos.
- 1994 e eleições anteriores a 1984 não têm tabela de votos por departamento na Wikipedia.
