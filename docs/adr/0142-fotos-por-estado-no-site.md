# 0142. Fotos guardadas por estado

Data: 2026-12-31

## Contexto

As fotos (ADR 0093, 0138) eram copiadas do Drive para `public/fotos/<cargo>/<subpasta>/`. O usuário pediu, de novo,
que a separação fosse por estado, e que só a pasta do Drive do projeto seja a fonte.

## Decisão

`scripts/fotos-drive.mjs` grava cada foto em `public/fotos/{uf}/` (pastas de estado em qualquer nível do Drive, como
«Governador/Governador - Minas Gerais») ou `public/fotos/brasil/` (Presidente, Vice-Presidente). O cargo da pasta
continua no índice só como preferência (ADR 0138); a mesma «Nome Ano» em duas pastas de cargo do mesmo estado vira uma
foto só, sem cargo, valendo para os dois. A raiz continua sendo a pasta em `data/fotos-drive.json`; as fotos que saem
do Drive saem do site.

## Ajuste

Foto de mais de 30 anos antes ou depois da eleição não vale mais, em nenhum cargo: era outra pessoa com o mesmo nome
(«Gabriel» de 2026 e Gabriel Passos de 1950; Israel Pinheiro de 1998 e o de 1965; «Altino» de 2022 e Altino Arantes).
