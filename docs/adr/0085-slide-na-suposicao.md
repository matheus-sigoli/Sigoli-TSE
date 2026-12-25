# 0085 — Slide na suposição, com alerta, e logos embaixo no legislativo

## Contexto
O Matheus pediu o slide também na suposição, com um alerta de que a suposição é feita com inteligência artificial e o
link do site para os resultados reais; e, no modelo legislativo, a logo do partido no canto de baixo, à direita, da faixa.

## Decisão
- Suposição: botão «Gerar slide do resultado» no painel (além do item «Slide» no menu de baixar do mapa). O botão leva a
  apuração ao fim antes de montar o slide. O mapa ganhou `pedidoSlide`: cada número novo pede o slide de fora dele.
- `DadosSlide.suposicao`: o gerador mostra o alerta, com o link, no topo da janela e desenha-o no slide (faixa no pé, no
  legislativo; duas linhas no canto de baixo, à esquerda, no majoritário, onde o pé do meio é dos candidatos menores).
- Legislativo: a logo desce para o canto inferior direito da faixa; o nome e o vice usam a largura toda e a composição
  para antes da logo.
