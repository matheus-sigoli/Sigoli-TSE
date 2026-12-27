# 0113 — Sem os `__next._tree.txt` no Worker do site

## Contexto
Com os prefeitos antigos (ADR 0112) o out/ do site passou de novo do limite de 20 mil arquivos por Worker (20.188 depois de
apagar os `_full`, ADR 0080), e o deploy de `sigoli-tse` falhou (código 10304).

## Decisão
`build:cloudflare` também apaga os `__next._tree.txt` (um por página, ~4.900). Testado com o out/ servido localmente sem
eles: a pré-busca do `_tree` dá 404 e é ignorada, e o clique num link segue como navegação do cliente (pede `<rota>.txt`, sem
recarregar a página). Perde-se só a pré-busca. Fica em ~15.300 arquivos.
