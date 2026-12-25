# 0084 — Enxugar as eleições de outros países

## Contexto
O site cresceu com muitos cargos de outros países, e o Worker de dados beira o limite de 20 mil arquivos (ADR 0080).
O Matheus escolheu numa lista o que sai, por país e cargo (não por ano).

## Decisão
Saem, com os arquivos de dados, a aba de cargo e os textos:
- Alemanha: 1º voto (Erststimme) e europeias. Fica o 2º voto do Bundestag.
- Colômbia: Senado, Câmara, governador, prefeito, assembleia e concejo (CEDAE, ADR 0078). Fica o presidente.
- Costa Rica: deputados. Fica o presidente.
- França: legislativas e europeias (e a malha de comunas de 2024, só usada pelas legislativas de 2024). Fica o presidente.
- Japão: Câmara dos Conselheiros (proporcional e prefeituras). Fica a Câmara dos Representantes.
- Paraguai: Senado e intendentes. Fica o presidente.
- Rússia: Duma e governadores. Fica o presidente.

Os scripts que geravam esses dados continuam no repositório, para refazer se um dia voltarem.

## Consequências
- Cerca de 2.400 arquivos a menos em public/ (a maior parte da França, no Worker de 2000, e da Rússia, no de 2004);
  uns 160 a menos no Worker de dados.
- Endereços antigos dessas eleições (por exemplo /franca/leg-2024) passam a dar 404.
