# 0054 — França: legislativas, europeias e bureaux de vote

## Contexto
O Matheus pediu os resultados completos da França por comuna e por local de votação (bureau de vote), a partir do
data.gouv.fr. Escolheu: presidenciais, legislativas e europeias; bureaux desenhados como áreas.

## Decisão
- Fonte única: "Données des élections agrégées" (general_results e candidats_results em parquet, por bureau, de 1999
  a 2026). `scripts/franca/eleicoes.py`, no workflow `fr-eleicoes.yml`, grava:
  - `public/data/fr/legislativas/leg-{ano}[-2t].json` (2002–2024): os votos somados pela nuance que o Ministério deu a
    cada candidato, porque cada uma das 577 circunscrições tem os seus candidatos;
  - `public/data/fr/europeias/eur-{ano}.json` (1999–2024): por lista nacional (1999, 2019, 2024, com nome e cor de
    cada lista) ou, de 2004 a 2014 (listas por circunscrição regional), pela nuance da lista. As listas e nuances com
    menos de 0,3% dos votos ficam em «Outras listas».
  - `public/data/fr/locais/{eleicao}/{dep}.json`: o resultado de cada bureau, só dos que existem nos contornos.
- Bureaux: "Proposition de contours des bureaux de vote" (Etalab, a partir dos endereços dos eleitores no REU),
  simplificados com o mapshaper e partidos por departamento (`public/geo/fr/distritos/{dep}.json`). O id é
  `{comuna}_{bureau}`. Os contornos são os atuais: nas eleições antigas, os bureaux cujo número mudou ficam fora do mapa
  (casam de 93% dos votantes em 2002 a 98% em 2022); a eleição só ganha a visão por bureau se casar 80% ou mais
  (`src/lib/franca-bureaux.json`).
- No explorador simples, `EleicaoSimples.cargo` (pasta dos dados) e `PaisSimples.cargos` (rótulos): um seletor
  «Tipo de eleição» antes do ano. O nível de bureaux reaproveita o de distritos do Chile (`bai`).
- Malha das comunas de 2024 para as eleições de 2024; as outras usam a do ano com malha mais próximo antes delas.
- Os arquivos da França (cerca de 4 mil) saem do Worker de dados, que beira o limite de 20 mil arquivos, e vão para o
  Worker das municipais de 2000 (`build:municipal-ano`, `src/lib/dados.ts`).

## Consequências
- Legislativas mostram votos por nuance, não cadeiras; no 2º turno só entram as circunscrições que tiveram 2º turno.
