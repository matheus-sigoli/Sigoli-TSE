# 0103 — Menos arquivos no Worker de dados

## Contexto
O Worker `sigoli-tse-dados` chegou a 18.977 arquivos (limite de 20 mil por Worker na Cloudflare), e cada eleição
nova do acervo soma alguns. O Matheus pediu para reduzir o máximo possível.

Os maiores grupos eram arquivos que não são de um ano: `geo/locais-areas/{uf}/{ibge}.json` (áreas dos locais de
votação, 5.597), `geo/bairros/{uf}/{ibge}.json` (bairros do IBGE, 2.646) e as eleições dos outros países (Espanha,
Argentina, EUA etc., 2.270). Os Workers municipais (um por ano, ~11,4 mil arquivos) têm folga.

## Decisão
Em dois passos, como na França/Rússia/1998/República Velha (sem o site apontar para um Worker que ainda não tem os
arquivos):
1. (#119) `build:municipal-ano` copia `geo/locais-areas` para o Worker de 2000, `geo/bairros` para o de 2004 e os
   países (`es ar us co cl pe mx pt jp bo de uy uk cr py`) para o de 2008.
2. `lib/dados.ts` passa a buscar lá (`LOCAIS_AREAS`, `BAIRROS_IBGE`, `OUTROS_PAISES`) e `build:dados` deixa de copiar.

## Consequências
- Worker de dados: 18.977 → 8.600 arquivos.
- Workers municipais: 2000 → 16.279, 2004 → 14.012, 2008 → 14.381 (todos abaixo de 20 mil).
- País novo: acrescentar a sigla em `OUTROS_PAISES` e na lista do `build:municipal-ano`/`build:dados`.
