# 0072 — Logos dos partidos a partir da pasta do Matheus

## Contexto
O slide (ADR 0066–0068) desenha a logo do partido num círculo branco. O Matheus juntou as logos do Brasil (República
Populista e Nova), dos EUA e das principais da Espanha numa pasta própria, com um padrão de nomes: uma logo só fica direto
na pasta do país (`SIGLA.ext`); quando o partido teve várias, ficam numa subpasta, como `SIGLA (1982-1986).ext`,
`SIGLA (1994).ext`, `SIGLA (até 2022).ext` ou `SIGLA (2024-ATUAL).ext`. Para os outros países, as logos vieram da Wikidata
(propriedade P154, com os períodos de uso quando existem) ou, sem ela, da caixa de informações do artigo na Wikipédia,
seguindo o mesmo padrão (`scripts/logos/baixar.py`, listas em `scripts/logos/lista*.txt`).

## Decisão
- `scripts/logos-importar.py` lê a pasta, entende o padrão (inclusive prefixos de número, «a» no lugar do hífen e as eras do
  Brasil: Populista vale de 1945 a 1965 e Nova de 1966 em diante quando o arquivo não traz anos), reduz as imagens a
  256 px em WebP e grava `public/logos/{país}/*.webp` e o manifesto `{país: {chave: [[de, até, arquivo]]}}`.
- O nome do arquivo vira a chave usada pelo site por `scripts/logos/aliases.json` (ex.: «UNIÃO BRASIL» → `UNIÃO`, «EH BILDU»
  → `BILDU`, «Democratic» → `Partido Democrata`). Siglas repetidas na mesma era (PSD 41 × 55, PMB 26 × 35) ganham os anos
  pelo número da pasta.
- No slide vale a logo cujo período contém o ano da eleição; uma logo sem anos vale sempre, mas uma de período ganha dela.
  Num buraco entre períodos, vale a mais próxima até 2 anos de distância; fora disso, fica a sigla.
- Logos que a Wikipédia só tinha como foto de pessoa ou documento ficaram de fora.
