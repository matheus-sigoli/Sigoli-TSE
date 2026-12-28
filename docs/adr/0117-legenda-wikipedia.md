# 0117 — Legenda do mapa para a Wikipédia

## Decisão
O quadro «Mapa para a Wikipédia» (ADR 0106) gera também a legenda em wikicódigo, com as cores do mapa, as faixas de
porcentagem (as do site: 40% - 49%, 50% - 59%…) e quantos municípios cada candidato venceu em cada faixa, contados como o
mapa pinta (`src/lib/legendaWiki.ts`):
- turno único ou decidido no 1º turno: colunas (`{{col-start}}`, `{{col-2}}`, `'''Nome (PARTIDO)'''`,
  `{{Legend|cor| faixa (n)}}`, `{{col-end}}`), com «no 1º turno» só nos cargos que têm 2º turno;
- com 2º turno no estado: `{{Switcher}}` com os dois mapas (os nomes dos arquivos baixados de cada turno), cada um com a
  legenda em colunas e o total de municípios, abrindo no 2º turno (`|default=2`). O outro turno vem do arquivo do estado.
Empates entram como «Empate (n)», em cinza.
