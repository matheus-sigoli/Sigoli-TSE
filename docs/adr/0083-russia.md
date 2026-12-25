# 0083 — Rússia: região, distrito municipal e seção eleitoral

## Contexto
O Matheus pediu a Rússia desde 1991, por município e por local de votação, com as fontes CIK, Open Election Data Index,
dkobak/elections, RED (Tarasenko) e SAGE.

## Decisão
- Votos: protocolos de cada seção (UIK) da CIK raspados por Shpilkin e Shukshin (dkobak/elections), 2000–2026, presidente
  e Duma (lista nacional); «contra todos» (até 2004) vai como branco. Governadores 2019, 2020, 2022 e 2023: SAGE (sem nulos).
- Lugar: coordenadas das seções da SAGE (2012–2024; desde 2013 o número da seção é único na região, e onde falta vale o da
  mesma seção na eleição mais próxima, o que cobre 2026). Ponto → distrito municipal do geoBoundaries (ADM2). Seção sem ponto →
  distrito da sua TIK (o mais comum entre as seções com ponto; antes de 2012, pelo nome da TIK comparado ao do distrito).
  Moscou e São Petersburgo não têm distritos na malha e entram inteiras. Seções (pontos) só de 2012 em diante.
- Crimeia e Sebastopol entram no total do país, como no resultado oficial, mas ficam fora do mapa (o geoBoundaries os põe
  na Ucrânia); os quatro territórios anexados em 2022 não têm dados por seção. Exterior e Baikonur vão em «exterior».
- 1996 (dois turnos): por súdito federal, das tabelas da Wikipedia em inglês. 1991, 1993, 1995 e 1999 ficam de fora: as
  fontes abertas não trazem votos por região (a Wikipedia em russo tem 1993 e 1995 só em porcentagem, sem o eleitorado).
- O RED traz coordenadas também, mas o arquivo não abre aqui (memória) e as bases de endereço vieram cortadas; ficou como fonte
  citada. Os arquivos (~600) ficam no Worker municipal de 2004 (o de dados beira 20 mil arquivos).
