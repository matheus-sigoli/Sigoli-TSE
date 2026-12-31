# 0134 — Painel nacional nos anos de resumo, slide do mapa para a Wikipédia e exterior de 1998

## Contexto
Em Presidente e Vice de 1950, 1955 e 1960 o br.json é de resumo (vencedor e % por município): o painel só mostrava a
lista «Resultado por estado», sem os candidatos com foto e sem o botão de slide. O Matheus pediu o painel como o de
2026, mantendo a lista por estado, e o slide também a partir do mapa para a Wikipédia. Em 1998 o exterior ficava cinza.

## Decisão
- Nesses anos, no Brasil por município, o Explorador lê também o estados.json (resultado nacional completo, soma dos
  estados) e o painel mostra os candidatos por ele (foto, %, votos, «Vencedor em N municípios»), seguidos do
  «Resultado por estado». O mapa continua o do resumo; clicar num candidato deixa só os municípios em que ele venceu.
  O slide sai do mesmo resultado nacional, com o mapa da tela (degradê, «Só o vencedor» ou parcial).
- Mapa para a Wikipédia: botão «Gerar slide com este mapa», que abre o gerador de slide com o mapa da Wikipédia.
- Exterior de 1998: o municipios.json do ano não tinha as cidades do exterior (uf zz); entram as 70 que existem nos anos
  seguintes com o mesmo código do TSE. Três códigos só de 1998 (29017, 29157, 98108) ficam sem país até achar o nome.
