# 0081 — Logos iguais viram um arquivo só

## Contexto
Muitas logos de coligação que o Matheus definiu são a mesma imagem do partido que encabeça a chapa (Brasil Pronto Pra Mais,
Coligação Lula Presidente, Frente Brasil Popular… = PT). Cada uma virava um .webp, e o Worker do site tem limite de 20 mil
arquivos (ADR 0080).

## Decisão
- `scripts/logos/dedup.py`: arquivos com o mesmo conteúdo em `public/logos/<código>/` ficam um só (o nome sem «auto-» e, entre
  esses, o mais curto, normalmente o do partido); o manifesto aponta todas as chaves para ele. Roda no importador da pasta
  (`logos-importar.py`) e nas logos automáticas (`logos/auto.py`).
- O importador não relê mais a pasta `logos-auto`: guarda as entradas `auto-` do manifesto atual e as devolve para as chaves
  que a pasta do Matheus não tem (a dele sempre ganha), com os nomes que o `auto.py` dá.
- A pasta no computador do Matheus fica como está; só o site deixa de guardar cópias. De 453 para 419 arquivos.

## Adendo (24/12/2026)
Ao juntar iguais, uma entrada automática pode passar a apontar para um arquivo da pasta (sem «auto-»); para a próxima
importação não perder essa chave, `scripts/logos/chaves-auto.json` guarda as chaves que vieram das automáticas.
