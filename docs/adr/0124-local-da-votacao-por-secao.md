# 0124 — O local de cada seção vem da própria votação por seção

## Contexto
No mapa de Curitiba de 2016 (Prefeito, 2º turno), 145 dos 449 locais ficavam sem resultado e alguns locais tinham 5 a
87 vezes mais votos que eleitores. O cadastro de locais do TSE (`eleitorado_local_votacao_2016`) traz, para o 2º turno,
1.637 seções de Curitiba com o local renumerado, enquanto a votação por seção (`votacao_secao_2016_PR`) usa os mesmos
414 locais nos dois turnos. O `scripts/zonas-locais.mjs` punha o voto no local do cadastro.

## Decisão
- O voto vai para o local que a própria linha da votação por seção traz (`NR_LOCAL_VOTACAO`), quando o cadastro conhece
  esse local (tem nome e ponto); senão para o local que o cadastro (ou o detalhe) dá para a seção — também em 2000 e nos
  anos sem a coluna. Os aptos de cada seção continuam do cadastro. (A primeira versão punha sempre o local da linha e,
  em 2014, mandava votos para locais fora do cadastro, sem ponto no mapa.)
- Local que só aparece no cadastro do 2º turno e não recebeu voto não entra no cadastro de pontos do site.
- `scripts/auditar-locais.py` confere todos os anos, cargos, turnos e cidades: locais do cadastro sem resultado (mais de
  10%), resultados fora do cadastro e locais inchados (comparecimento acima de 1,5 vez o eleitorado do cadastro). Grava
  `data/auditoria-locais.csv` (fora do git), lido pelo painel administrativo (artefato interno).
- Workflow "Locais de votação (refazer anos)" refaz 2010 a 2024 (os anos com cadastro); nos anos municipais roda antes o
  `municipal-tse.mjs`, porque o `zonas-locais.mjs` lê a base completa em `.cache/municipal`. 2026 fica para o workflow
  "Dados de zonas e locais" (hoje parado no 403 do TSE em corrigir-anulados).

## Ainda sem resultado depois disso
Locais cujas seções foram todas agregadas a uma seção de outro local (o voto conta no local da seção principal) e
locais que não funcionaram; a auditoria mostra quantos.
