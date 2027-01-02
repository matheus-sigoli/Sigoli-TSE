# 0154 — Logo no lugar da foto, «Outros candidatos», total do recorte e correções de dados

## Contexto
Muitos candidatos (sobretudo os de baixo) não têm foto na pasta; o usuário deixou representações em
«Apresentação/Sem foto, com logo» e «Apresentação/Outros candidatos». Também: região ou município escolhidos dentro de um
estado mostravam o total do estado; correções apontadas pelo analista e pelo buscador; Tancredo 1985 com a foto de MG 1982.

## Decisão
- Slide: sem foto e com logo do partido, a logo ocupa o quadro da foto (quadro claro, logo inteira) e o círculo do partido
  some — nos três modelos majoritários (grandes e de baixo) e no legislativo. Sem logo, fica a silhueta como antes.
- «Outros candidatos (somar o resto)»: o último lugar de baixo vira um quadro só de texto, cinza (#8C8C8C), com a soma dos
  que não aparecem e quantos são.
- Painel: com região, município ou seleção dentro do estado, o total vem do recorte no próprio arquivo quando ele tem
  votos ali (`recorteComVotos`); o total do estado (estados.json, ADR 0143) só vale para o estado inteiro ou recorte sem
  votos.
- `acharFoto`: em Presidente e Vice vale a foto de uma pasta de estado com o nome inteiro (abaixo da do próprio cargo).
- Dados: `scripts/vices-repetidos.py` tira o «vice» que é o titular com outra grafia (12 chapas de prefeito);
  Senador ES 1982 por partido (o mapa do DataCross soma as sublegendas) com o total oficial do TRE-ES; totais de
  Governador MT 1955 e GO 1947 pelo TSE (Dados Estatísticos, via banco do FGV CPDOC), mapa como estava.
  Senador PE 1947 fica com os três candidatos (decisão do usuário).
