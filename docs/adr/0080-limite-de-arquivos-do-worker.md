# 0080 — Limite de 20 mil arquivos do Worker do site

## Contexto
Com as logos automáticas (ADR 0079), o out/ do site chegou a 20.045 arquivos, e o build da Cloudflare falhou: o limite é de
20 mil arquivos por Worker. Quase tudo são os .txt do roteador do Next (4 por página: `<rota>.txt`, `__next._tree.txt`,
`__next.<segmento>.__PAGE__.txt` e `__next._full.txt`).

## Decisão
`build:cloudflare` apaga os `__next._full.txt` (~3.900). Testado com o out/ servido localmente: a pré-busca pede `_tree` e
`__PAGE__`, a navegação pede `<rota>.txt`; o `_full` nunca é pedido, e a navegação entre páginas e países segue sem recarregar.
Fica em ~16.100 arquivos. Se voltar a apertar, as logos podem ir para o Worker de dados.
