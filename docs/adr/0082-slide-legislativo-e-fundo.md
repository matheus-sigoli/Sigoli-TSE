# 0082 — Slide: modelo legislativo e imagem de fundo

## Contexto
O Matheus mandou o «Modelo LEGISLATIVO» (Apresentação/Modelo LEGISLATIVO.png): numa eleição legislativa o que importa é
quantas cadeiras cada partido ou coligação ganhou. Pediu também uma imagem de fundo no slide, desfocada em 30%, atrás da marca
d'água.

## Decisão
- `GeradorSlide` ganha o campo «Modelo»: majoritário (o de antes) ou legislativo. O legislativo abre sozinho quando a eleição
  tem cadeiras (`DadosSlide.legislativo` ou `cadeiras` nos candidatos): Espanha (Congreso) e Portugal (legislativas) já mandam.
- Legislativo: até 5 partidos pela ordem das cadeiras (os dois primeiros maiores), cada um com foto do líder, faixa na cor do
  partido (líder, partido/coligação, partidos, %, votos, logo) e a caixa das cadeiras; o mapa à direita (arrastável, com o mapa
  menor); embaixo, a barra governo × oposição com a linha da maioria (editável), e os totais. Quem é governo se marca nos campos;
  o nome das cadeiras («ASSENTOS», «ESCAÑOS»…) e as cadeiras de cada partido também se editam. Bandeira ou brasão opcional no canto.
- Imagem de fundo nos dois modelos: cobre o slide, desfocada (padrão 30% = 12 px, até 40 px), com as cores e a marca d'água por
  cima. Fica só no navegador, como as fotos.
