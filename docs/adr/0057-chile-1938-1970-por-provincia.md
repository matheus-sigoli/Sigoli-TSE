# 0057 — Chile 1938–1970 por província

## Contexto
Pedido: resultados "os mais antigos possíveis". Para o Chile, a SERVEL só tem dados abertos de 1989 em diante. A Wikipedia em espanhol traz, para cada presidencial de 1938 a 1970, uma tabela "Resultados por provincia" (as 25 províncias de 1937–1974). Antes de 1938 as províncias eram outras (1928–1936: 16) e as tabelas não cobrem todas.

## Decisão
- `scripts/chile/historico.py` lê as páginas guardadas no ramo `wiki-fontes` e grava `public/data/cl/presidente/{1938..1970}.json` (só nível 1, sem inscritos). Departamentos de Santiago listados à parte (até 1946) são somados à província. Em 1938/1942 Osorno votava com Llanquihue: `alias`.
- Malha `public/geo/cl/prov1937/pais.json`: as comunas atuais agrupadas (mapshaper `-dissolve`) pela província a que pertenciam, conforme `scripts/chile/provincias-historicas.cjs` (por província atual, com Constitución/Empedrado em Maule, Coelemu em Concepción, San Antonio em Santiago, Isla de Pascua em Valparaíso). O contorno é aproximado e isso está dito na nota.
- `EleicaoSimples` ganhou `n1` e `nivelN1`: a eleição pode ter sua própria divisão de nível 1; o explorador troca `pais.n1`/`pais.niveis` só para ela.

## Consequências
O Chile vai de 1938 a 2025. 1920–1932 ficam de fora (outra divisão, sem malha).
