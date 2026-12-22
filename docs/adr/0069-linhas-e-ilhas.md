# 0069 — Espessura das linhas e ilhas distantes

## Contexto
Pedido: escolher a espessura das linhas em px (padrão 0,050 px por local de votação e 0,100 px por município) e poder esconder ilhas remotas para o mapa ficar legível (Vitória-ES, com Trindade e Martim Vaz; Pernambuco, com Fernando de Noronha perto do mapa, em cima, por padrão).

## Decisão
- Botão «Linhas e ilhas» na barra do mapa: espessura em px (uma para as divisões finas — locais, seções — e outra para as demais), guardada no navegador, com «Padrão» para voltar. Padrões: 0,05 px (fino) e 0,1 px (municípios); as divisas entre estados continuam com 0,8 px. Vale na tela, no SVG/PNG baixado e no slide.
- Ilhas (`src/lib/ilhas.ts`): o núcleo do mapa são as maiores partes (98% da área) e o que encosta nelas (folga de 8% do tamanho); o resto é distante. Modo «Aproximar» (padrão): uma ilha que é uma unidade inteira (Fernando de Noronha) vai para cima do mapa, junto à borda direita; um pedaço distante de outra unidade (Trindade, de Vitória) some. «Ocultar» some com tudo o que é distante; «Posição real» mostra como na malha.
- Divisas, fundo e círculos de locais seguem a mesma regra; o enquadramento usa o mapa ajustado.

## Consequências
- O mapa aproximado não está em escala real de posição; a escolha fica no navegador e vale para todos os mapas.
