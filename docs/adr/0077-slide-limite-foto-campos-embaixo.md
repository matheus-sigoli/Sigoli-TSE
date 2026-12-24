# 0077 — Slide: foto presa ao quadro e campos embaixo da prévia

## Contexto
Arrastando a foto para muito longe, sobrava espaço vazio no quadro. E os campos à direita da prévia apertavam a tela e não
ajudavam no celular.

## Decisão
- O arrasto e o zoom ficam presos (`limitar`): foto maior que o quadro não deixa borda vazia; foto menor (só com o fundo tirado,
  zoom abaixo de 1) não sai do quadro. Com o fundo original, o zoom mínimo é 1.
- Os campos ficam embaixo da prévia, em grade (Slide, Mapa menor, um cartão por candidato); a prévia não passa de ~60% da altura.
- Clicar (sem arrastar) num candidato na prévia rola até os campos dele, foca o nome e realça o cartão; clicar no resto leva aos
  campos gerais.
