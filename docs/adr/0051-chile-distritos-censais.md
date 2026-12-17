# 0051 — Chile: distritos censais (bairros) somados dos locais de votação

## Contexto
O Matheus apontou a cartografia do Censo 2017 (INE, «Microdatos Censo 2017 — manzana» no geoportal.cl) para ter um
nível como as seções/bairros do Brasil. O Chile não tem malha de seções eleitorais; o voto é contado por mesa, dentro
de um local (ADR 0049).

## Decisão
- `scripts/chile/ine-baixar.sh` + `ine-distritos.py` (workflow «Fontes Chile (INE)», ramo `cl-ine`) baixam as manzanas
  urbanas e as juntam por distrito censal (CUT da comuna + CODIGO_DIS), com o nome do distrito: 1.412 distritos.
- `scripts/chile/locais.py` põe cada local com ponto no distrito que o contém (da mesma comuna) e soma as linhas (`bai`);
  a malha vai para `public/geo/cl/distritos/{regiao}.json` (scripts/paises/malha-simples.mjs).
- Novo nível do explorador simples, `bai` («Distritos»), dentro de uma região: só os distritos com local (950), comunas
  de fundo.

## Consequências
- Área rural fica sem distrito (a cartografia de manzanas é urbana) e aparece pela comuna de fundo.
