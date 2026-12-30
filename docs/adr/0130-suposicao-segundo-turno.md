# 0130 — Simulador de 2º turno na Suposição

## Contexto
O Matheus pediu, na Suposição, um simulador de 2º turno: a partir do resultado do 1º turno simulado, escolher para onde vão
os eleitores de quem ficou de fora.

## Decisão
- `Cenario.segundo = { a, b, transf: [{ cand, a, b }] }`: os dois finalistas e, para cada eliminado, o % dos eleitores dele
  que vota em cada finalista; o resto vota branco, nulo ou não vai votar (sai dos válidos).
- `projetar`: em cada área, depois do 1º turno (com ajustes, retiradas e geografia), `aplicarSegundo` passa as fatias dos
  eliminados aos finalistas; quem votou num finalista repete o voto. O mapa do 2º turno sai da geografia do 1º turno.
- Padrão (`transfPadrao`): 55% para o finalista do lado mais perto e 15% para o outro; lados iguais, 35% e 35%.
- No placar, quando o 1º turno não decide, o botão «Simular o 2º turno» cria o cenário com os dois mais votados e começa a
  apuração; o editor «2º turno» troca os finalistas e os %; «Voltar ao 1º turno» desfaz. O cenário vai junto no link (#c=).
