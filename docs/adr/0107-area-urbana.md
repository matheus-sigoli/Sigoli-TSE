# 0107 — Só a área urbana

## Contexto
Em estados grandes, os municípios rurais extensos dominam o mapa, embora a maior parte dos votos esteja nas cidades.

## Decisão
Opção «Só a área urbana» no painel da esquerda (mapa de um estado por município; `?urb=1`): cada município é pintado só
na mancha urbana dele, com a cor do resultado do município; o resto fica com o contorno dos municípios. As manchas são
os setores urbanos do Censo 2022 do IBGE, já juntados por município no DataCross (huggingface.co/datasets/octoz/eledata,
`g/sit.fgb` e `v/_sit.json`), simplificadas por UF em `public/geo/urbano/{uf}.json` (`scripts/urbano-datacross.sh`).

## Consequências
São as manchas de 2022 para todos os anos; em anos antigos, município que ainda não existia fica sem a cor da sede.
