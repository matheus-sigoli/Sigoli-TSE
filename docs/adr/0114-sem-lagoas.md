# 0114 — Sem as lagoas no mapa

## Contexto
A malha do IBGE traz as lagoas Mirim e dos Patos (RS) como «áreas operacionais» (4300001 e 4300002). Sem voto, elas
ficavam sempre cinzas no mapa do RS e do Brasil. No mapa para a Wikipédia (ADR 0106), a cidade por baixo das áreas era
pintada de cinza, e o que as áreas dos locais não cobrem (lagoas e represas, ex.: Salvador) aparecia cinza.

## Decisão
- `buscarMalha` tira 4300001 e 4300002 das malhas do RS e do Brasil (vale para todos os anos e para os mapas baixados).
- No mapa para a Wikipédia, a cidade por baixo fica só com o contorno, sem preenchimento.
