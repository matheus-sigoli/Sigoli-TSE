# ADR 0028 — Distritos e subdistritos do IBGE como "bairros" nas cidades sem bairros

- Status: Aceita (amplia a ADR 0009)
- Data: 06/12/2026

## Contexto
Os bairros do IBGE (Censo 2022) só existem em 895 cidades; nas outras (a capital paulista, o DF, Tocantins…) a visão
Bairros usava o nome de bairro do cadastro do TSE, em círculos. O app do Atlas Eleitoral (pasta tse-lv, `app.py`,
"malhas adicionais") agrupa os locais de votação pelo ponto dentro de outras malhas do IBGE: Bairros, Distritos,
Subdistritos e Áreas de Ponderação.

## Decisão
- Na visão **Bairros**, cada cidade usa a divisão mais fina do IBGE que tiver: os bairros (como antes); senão os
  **subdistritos** (onde um distrito não é dividido, o subdistrito é o próprio distrito); senão o nome do TSE, como
  antes. 1.724 cidades sem bairros do IBGE ganham 5.795 distritos/subdistritos (a capital paulista, 96 distritos; o DF,
  34). Todas as cidades com mais de um distrito também têm subdistritos, então não há caso "só distritos".
- Malha: `scripts/divisoes-gpkg.py` lê o GeoPackage de subdistritos (o mesmo do app, `Subdistritos.gpkg`, Censo 2022)
  e `scripts/divisoes.mjs` grava o TopoJSON da cidade no lugar dos bairros (`public/geo/bairros/{uf}/{ibge}.json`,
  id = CD_SUBDIST, `properties.t` = 'd' distrito | 's' subdistrito) e a põe em `cidades.json`.
- Resultados, como no app: cada local de votação vai para a divisão que contém o seu ponto (ou a mais próxima), e a
  divisão soma os resultados dos locais (`scripts/bairros-distritos.py`), em todos os anos com locais (2002–2026,
  e a eleição municipal de 2024 no arquivo da cidade). Local sem ponto continua no bairro do TSE. Sem baixar nada.
- No site: o rodapé diz "distritos e subdistritos: Censo 2022" e o contador conta "distritos".

## Consequências
- Rodar `bairros-distritos.py` de novo depois de regerar os dados de um ano (zonas-locais.mjs), senão as cidades
  voltam aos bairros do TSE.
