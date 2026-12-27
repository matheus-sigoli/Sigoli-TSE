# 0109 — Zonas eleitorais antigas do DataCross (1910–1990)

## Contexto
O DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz) publica resultados por zona eleitoral de eleições
antigas, quase sempre das capitais e de algumas cidades grandes, com o desenho das zonas (em geral «traçado presumido»,
a partir das zonas de 1998 e da origem de cada uma).

## Decisão
`scripts/datacross-zonas.py` lê cada eleição majoritária com nível «zona» (Presidente, Vice, Governador, Vice, Senador)
e, onde o site já tem o cargo na UF, grava `public/data/{ano}/{cargo}/{t}/zonas-cidade/{uf}.json` e
`public/geo/{ano}/zonas-cidade/{uf}.json`:
- cidade com duas ou mais zonas no DataCross → as zonas (chave `ibge-zona`), o desenho recortado pelo município da
  malha do ano; o que sobra do município da época vai para a zona vizinha de maior fronteira;
- só entra a cidade cuja soma das zonas confere com o resultado do site (1% por candidato); senão fica inteira;
- as outras cidades ficam inteiras (`ibge-0`).
UF que já tem zonas de outra fonte no ano (acervo, TSE) não é tocada; São Paulo em 1945 segue na visão da cidade
(ADR 0104). As regras de quais cargos e UFs têm zonas ficam em `src/lib/zonas-datacross.json`, lido por `temZonas`.
O rodapé credita o DataCross.
