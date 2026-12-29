# 0121 — Mapa parcial: municípios só com a porcentagem ou só com o vencedor (DataCross)

## Contexto
Em várias eleições antigas, a fonte que o DataCross reúne (jornais, mapas da Wikimedia Commons, Pertel, TREs) não traz os
votos por município: só as porcentagens (coluna pc = 1) ou só o vencedor (pc = 2), às vezes com a faixa da porcentagem
(pfx). Essas linhas ficavam de fora (ADR 0108), e estados como São Paulo em 1954 ficavam cinza.

## Decisão
- `scripts/datacross-parciais.py` põe esses municípios no arquivo do estado (ou no br.json do Presidente, quando ele é o
  arquivo por município), marcados com `q`: `'pct'` (c em centésimos de ponto) ou `'v'` (c = 1 no vencedor; `f` = faixa).
  Os que o arquivo já tem com votos ficam como estão; o total do estado continua o da fonte dele.
- O site não soma esses municípios (somas de regiões, cidades juntas); pinta pela porcentagem, pela faixa ou, sem ela,
  pela cor-base do vencedor; a dica diz «a fonte só traz o vencedor/as porcentagens»; o painel avisa «Mapa parcial».
- No br.json de resumo, o vencedor sem porcentagem vai com pct negativo (-1, ou -faixa).
- Na legenda da Wikipédia (ADR 0117), esses municípios entram como «Vencedor, sem a porcentagem (n)».
Feitos: Presidente 1910, 1930, 1945 (PI, PE); Governador 1947–1962, 1986, 1990; Senador 1958 (SC), 1966–1974 (PE), 1970 (ES).
