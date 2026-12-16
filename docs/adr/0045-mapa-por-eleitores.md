# 0045 — Mapa por eleitores

## Contexto
Pedido: ver no mapa como os eleitores se distribuem (em SP, os bairros com mais eleitores mais escuros).

## Decisão
- `?cor=eleitores` (caixa "Mapa por eleitores" nos filtros) pinta cada unidade do mapa (município, zona, bairro ou local)
  pelo eleitorado dela, em 7 faixas de roxo, do mais claro (menos eleitores) ao mais escuro. As faixas são os quantis
  das unidades na tela, para que a diferença apareça tanto no estado quanto dentro de uma cidade.
- Sem eleitorado no arquivo (eleições antigas), vale o comparecimento.
- A legenda no canto do mapa mostra as faixas (passando o mouse) e o menor e o maior valor.
