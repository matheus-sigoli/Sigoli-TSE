# 0091 — Eleições indiretas da ditadura (Colégio Eleitoral e biônicos)

## Contexto
O Matheus quer as eleições indiretas de 1964 a 1985 — presidente pelo Congresso e pelo Colégio Eleitoral, governadores
e senadores biônicos — com um diagrama de hemiciclo como o «arch-style» do parliamentdiagram.

## Decisão
- `scripts/wiki/colegio.py` lê as páginas da Wikipedia em português (ramo `wiki-fontes`): «Eleição presidencial no Brasil
  em {ano}» (votos, vice, abstenções, ausências, brancos) e «Senador biônico» (governadores 1966–1978, senadores 1978);
  grava `src/lib/colegio.json`.
- Página `/colegio`: uma aba por eleição (1964, 1966, 1969, 1974, 1978, 1985), hemiciclo (`src/lib/arco.ts`,
  `DiagramaArco`: uma bolinha por voto, fileiras de meio círculo com cadeiras proporcionais ao raio, grupos da esquerda
  para a direita), tabela, governadores e senadores biônicos. Link na página inicial.
- O desenho é feito no próprio site (não depende do parliamentdiagram.toolforge.org).

## Limites
- A votação por estado no Colégio Eleitoral não está na Wikipedia; os vídeos indicados pelo Matheus não podem ser
  lidos aqui. Fica para quando houver a lista (ex.: a votação nominal publicada pelo Congresso).
- Votos dos colégios estaduais nos biônicos: só os nomes e partidos.
