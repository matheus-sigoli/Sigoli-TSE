# 0074 — Suposição com Governador, Senador e zonas; celular mais enxuto

## Contexto
A suposição eleitoral (ADR 0044, 0062) no Brasil só partia de Presidente (eleição real) ou de um estado sem cargo próprio
(do zero), sempre por município. No celular, o topo dos mapas ocupava metade da tela e deixava o mapa minúsculo, e na
suposição o cenário ocupava a tela toda.

## Decisão
- Cargo (Presidente, Governador, Senador), estado («Brasil inteiro» só para Presidente) e detalhe (Municípios ou Zonas, as
  zonas só com um estado) no cenário (`cargo`, `ambito`, `nivel`; links antigos continuam valendo). Na eleição real, o
  arquivo do cargo no estado (`/data/{ano}/{cargo}/{turno}/{uf}.json` ou `zonas-cidade/{uf}.json`); do zero, o eleitorado
  de Presidente 2022 por município ou por zona. Senador é turno único; com duas vagas, o placar mostra os dois eleitos.
- Geografia eleitoral por zona com a mesma regra dos municípios: a fatia da direita na zona no 2º turno de Presidente de
  2022 menos a do país, e a do país tirada dos próprios municípios do estado (fatia − inclinação de cada um), para zona e
  município ficarem na mesma escala. O mapa de zonas é completado como no site (lib/zonasCheias.ts, ADR 0073).
- Celular: países e idioma numa linha, região e busca de local lado a lado, opções e apoio numa linha, abas de cargo numa
  faixa rolável e gaveta recolhida mais baixa. Na suposição, o cenário vira uma coluna que rola (até metade da tela) e
  recolhe com «Fechar cenário», com «Apurar» sempre à mão.
