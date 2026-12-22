# 0070 — Portugal: freguesias criadas depois da eleição

## Contexto
Freguesias criadas depois de uma eleição (Ilha, em Santana, 1989; Jardim da Serra, em Câmara de Lobos, 1996; Parque das Nações, 2012; várias nos Açores e no continente) não têm resultado próprio nela e ficavam cinzentas no mapa por freguesia — o Matheus notou na Madeira.

## Decisão
- `scripts/portugal/herancas.py`: para cada eleição, a freguesia da malha sem resultado (ou com a linha zerada) herda o da vizinha do mesmo concelho, com resultado, com quem tem a maior divisa em comum — de onde, em geral, a área saiu. Vai em `herda` {nova: herdeira} no arquivo da eleição.
- O mapa pinta a nova com o resultado da herdeira; clicar nela seleciona a herdeira; o texto ao passar o mouse diz «ainda não existia: resultado de …». A contagem de vitórias e as somas não contam a nova, para não somar duas vezes.

## Consequências
- Quando a freguesia nasceu de mais de uma vizinha, só a de maior divisa aparece.
- Cinco freguesias da Graciosa (Açores, 4501xx) em algumas eleições antigas continuam sem dado: nenhuma vizinha delas tem resultado.
