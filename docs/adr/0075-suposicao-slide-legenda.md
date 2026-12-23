# 0075 — Slide da suposição e partidos do país (legenda)

## Contexto
O slide eleitoral (ADR 0066–0073) só existia nos mapas de resultado. Na suposição fora do Brasil, a lista de partidos do
candidato era a do Brasil ou texto livre.

## Decisão
- Suposição: o menu «Baixar» do mapa ganha «Slide» depois da apuração. O slide recebe o resultado final da suposição (com quem
  vence ou vai ao 2º turno, pelas regras do país; Senador com duas vagas, os dois), o cargo e o lugar, «· suposição» no tipo
  e as logos do país (public/logos).
- Fora do Brasil, a lista de partidos de cada candidato (e dos incluídos) é a legenda do país:
  `public/data/suposicao/legendas.json`, feito por `scripts/suposicao/legendas.py` a partir da tabela «Cores e logos dos
  partidos» (sigla, nome e cor; a cor nova anotada vale no lugar da atual) e das bases da suposição (o lado esquerda–direita).
  Escolher um partido põe a cor e o lado dele no candidato.
