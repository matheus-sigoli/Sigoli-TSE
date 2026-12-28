# 0113 — Sem os `__next._tree.txt` no Worker do site

## Contexto
Com os prefeitos antigos (ADR 0112) o out/ do site passou de novo do limite de 20 mil arquivos por Worker (20.188 depois de
apagar os `_full`, ADR 0080), e o deploy de `sigoli-tse` falhou (código 10304).

## Decisão
`build:cloudflare` também apaga os `__next._tree.txt` (um por página, ~4.900). Testado com o out/ servido localmente sem
eles: a pré-busca do `_tree` dá 404 e é ignorada, e o clique num link segue como navegação do cliente (pede `<rota>.txt`, sem
recarregar a página). Perde-se só a pré-busca. Fica em ~15.300 arquivos.

## Atualização: sem os `__PAGE__.txt`
Sem o `_tree`, a pré-busca nunca chega a pedir o `__next.<segmento>.__PAGE__.txt`, então ele também é apagado (~4.900).
Testado do mesmo jeito: navegação no mesmo ano, entre cargos e para a página inicial segue sem recarregar. Cada página fica
com 2 arquivos (`.html` e `<rota>.txt`): ~10,5 mil arquivos no Worker, com folga para o site crescer.
