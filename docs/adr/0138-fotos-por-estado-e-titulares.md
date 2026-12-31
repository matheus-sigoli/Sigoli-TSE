# 0138. Fotos separadas por estado (não por cargo) e titular do cargo

Data: 2026-12-31

## Contexto

As fotos automáticas (ADR 0093) só valiam no cargo da pasta: a foto de Milton Campos na pasta Vice-Presidente não
aparecia na eleição para o Governo de Minas, e o governador de São Paulo que depois disputou o Senado ou a prefeitura
precisava de outra cópia da foto. O usuário pediu também o titular do cargo em cada eleição (em 1998, para presidente,
Fernando Henrique, candidato à reeleição).

## Decisão

- `acharFoto` deixa de descartar as fotos de outro cargo. O que restringe é o estado: a foto de uma subpasta de estado
  só vale nesse estado; as das pastas nacionais (Presidente, Vice-Presidente) valem em qualquer um. Foto de outro cargo
  só entra com o nome do arquivo (nome e sobrenome, 2+ palavras) inteiro no nome do candidato, e a do cargo certo
  ganha um bônus. O painel não filtra mais por cargo.
- `scripts/fotos-drive.mjs` lê o cargo e o estado de qualquer nível do caminho no Drive, então dá para organizar as
  fotos só por estado («São Paulo/Mario Covas 1994.png»); o caminho inteiro vira a pasta em /fotos.
- `scripts/titulares.py` gera `public/data/{ano}/titulares.json`: para cada cargo e lugar (br, UF, código do
  município), o vencedor da eleição anterior do mesmo cargo dentro do mandato (presidente 4–6 anos, governador 3–5,
  prefeito 3–6, senador 8 anos, as duas vagas), o mais recente por lugar. `data/titulares-substituicoes.csv` registra
  quem de fato ocupava o cargo quando o eleito saiu (Café Filho, Sarney, Itamar, Temer).
- O painel mostra «Titular: foto, nome (partido) · eleito em X» e «disputa a reeleição» quando o titular está entre os
  candidatos.

## Consequências

Mais candidatos ganham foto sem cópia no Drive. Substituições de governadores e prefeitos (renúncias, cassações) ainda
não estão no CSV: o painel mostra o eleito; podem ser acrescentadas no CSV quando pesquisadas.

## Ajustes (mesmo dia)

- A foto do cargo certo (ou sem cargo) sempre ganha da de outro cargo; a de outro cargo exige, além do nome inteiro,
  o mesmo primeiro nome, a mesma ordem, os sufixos iguais (Filho, Neto, Júnior) e até 30 anos de distância. Isso evita
  «Artur Bernardes» para Artur Bernardes Filho, «Rodrigues Alves» para Virgílio Rodrigues Alves e homônimos de outra
  época.
- O slide abre com o titular preenchido (no Senado, só quando é uma vaga) e com a foto dele do acervo.
- Pernambuco 1986: Gustavo Krause (PFL), vice que assumiu o governo, entra no CSV de substituições. Os outros casos
  vêm da aba «Titulares» da planilha de pesquisa, preenchida pelo usuário.
