# 0132 — Argentina por circuito de 2003 a 2015 (mapa do acervo)

## Contexto
O Matheus pôs na pasta Resultado o mapa interativo «Argentina 2003 a 2023 por circuito» (HTML com os dados embutidos) e a
planilha «Argentina 2V 2015 por circuitos» (na verdade por radio censal, estimada a partir dos circuitos). O site só tinha
os circuitos do país todo em 2019 e 2023 (DINE, ADR 0041).

## Decisão
- `scripts/argentina/circuitos-html.py` lê os dados do HTML e grava `public/data/ar/circ/{2003,2007,2011,2015,2015-2t}/`.
  Entram as unidades que são um circuito com um desenho de 2021; o circuito com letra sem desenho próprio vai para o
  circuito-mãe e Santa Fe usa o número-base, como na ADR 0041. Fundidas e totais de departamento ficam de fora (cinza).
- Conferido com a DINE em 2023 (2º turno): 1.783 de 1.786 circuitos iguais. Em 2019 e 2023 continua a DINE (mais completa).
- O HTML só tem 14 a 16 províncias por eleição: `EleicaoAR.circProvs` limita o nível Circuitos a elas.
- Sem eleitores, brancos e nulos por circuito (o HTML só tem os votos dos candidatos); «Outros» do HTML vão para Outros.
- A planilha por radio de 2015 (2º turno) fica para depois: o site só tem o desenho dos radios do AMBA, que já tem 2015.
