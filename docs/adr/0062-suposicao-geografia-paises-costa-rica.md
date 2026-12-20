# 0062 — Suposição: geografia eleitoral e todos os países; Costa Rica por distrito

## Contexto
Pedidos: (1) na Suposição (antes "Supositório", ADR 0044), o voto inventado deve seguir a geografia eleitoral — quem
vota mais na esquerda (no Brasil, no PT) tende a votar no candidato de esquerda, e o mesmo com a direita —, com todos os
países do site e o nome "Suposição"; (2) a Costa Rica completa por cantão e distrito, com o TSE da Costa Rica.

## Decisão
### Suposição
- Cada candidato tem um **lado** (esquerda, centro-esquerda, centro, centro-direita, direita: −1 a +1). No Brasil, o
  partido escolhido da lista sugere o lado (tabela aproximada `LADO_BR`), que a pessoa muda à vontade.
- Cada área tem uma **inclinação**: a fatia da direita entre os votos de esquerda + direita numa eleição de referência,
  menos a do país (−0,5 a +0,5). Brasil: 2º turno de 2022 (Bolsonaro × Lula).
- Fatia do candidato i na área u (do zero) = % pedido × e^(5 × força × lado_i × inclinação_u) × variação sorteada, e um
  fator por candidato (6 passadas) traz o total do país de volta ao % pedido, antes dos ajustes por região e das
  coligações. A força (0 a 100%) é um deslizante; os candidatos incluídos à mão numa eleição real seguem a mesma regra.
- **Outros países**: `scripts/suposicao/montar.ts` grava `public/data/suposicao/{pais}.json` com as áreas do arquivo
  nacional de contornos (comunas, distritos, municípios, condados, freguesias, departamentos…), o eleitorado, a região
  (para os ajustes e o % por região), a inclinação e as eleições mais recentes área a área (ponto de partida "eleição
  real"). Referências: Chile 2021-2v (Boric × Kast), Peru 2021-2v (Castillo × Fujimori), Uruguai 2024-2v (FA × PN),
  Colômbia 2018-2t (Petro × Duque), Bolívia 2020 (MAS × CC e Creemos), Paraguai 2023 (Concertación × ANR), Alemanha 2025
  (SPD, Grüne, Linke, BSW × CDU/CSU, FDP, AfD), França 2022 1º turno (esquerdas × LR, RN, Reconquête, DLF), Costa Rica
  2018-2t (PAC × Restauración Nacional), Espanha Congreso 2023 (PSOE, Sumar e esquerdas regionais × PP, Vox),
  Argentina 2023-2t (UP × LLA), México 2024 (Morena × PAN-PRI), EUA 2024 (D × R; sem eleitorado no arquivo: votos dados),
  Portugal 2025 (PS e esquerdas × AD, Chega, IL). As classificações são aproximadas e editáveis.
- Quem vence: maioria absoluta ou 2º turno; Argentina (45% ou 40% com 10 pontos), Bolívia (50% ou 40% com 10), Costa Rica
  (40%); turno único no Paraguai, México e EUA (voto popular); "mais votado" nas eleições de listas (Alemanha, Espanha,
  Portugal).

### Costa Rica
- `scripts/costarica/montar.py`: «Cómputo de votos» do TSE (Excel, 2002–2026): presidente (1ª e 2ª voltas) e deputados por
  distrito administrativo; 2002 e 2006 dos quadros "distrito y distrito electoral" (só a linha do distrito). Conferido:
  2022-2t Chaves 52,86%, 2014-2t Solís 77,76%, 2026 Fernández 48,6% (sem o exterior).
- Códigos na divisão de 2026 (os da malha): distritos que viraram cantões (Río Cuarto, Monteverde, Puerto Jiménez) e
  quadros sem número de distrito (contados em ordem) são ligados pelo nome dentro da província; "CANTÓN 15 TURRIALBA"
  (erro da fonte) é o cantão 5.
- `scripts/costarica/malha.sh`: COD-AB da OCHA (HDX), províncias, cantões e distritos; a Ilha do Coco fica fora do desenho.
- Fontes no ramo `cr-fontes`; 1953–1998 seguem por província (ADR 0050).
