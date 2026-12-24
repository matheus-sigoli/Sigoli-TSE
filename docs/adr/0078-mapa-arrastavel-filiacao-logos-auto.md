# 0078 — Mapa arrastável no slide, filiação dos candidatos e logos automáticas

## Contexto
No slide, o mapa do meio ficava sempre no mesmo lugar e, em países compridos (França, Chile), encostava no nome dos
candidatos. Nas presidenciais em que o site guarda o candidato pelo nome (Portugal, Colômbia, Chile, Peru…), o slide não
achava logo: a chave era «SOARES CARNEIRO», não «AD». E muitas logos ainda faltavam na pasta do Matheus.

## Decisão
- **Mapa:** arrastar o mapa na prévia o sobe, desce ou leva um pouco para os lados; a roda do mouse sobre ele muda o
  tamanho (40–180 %). Nos campos há «Mapa para cima ou para baixo», «Tamanho do mapa» e «Mapa no lugar de antes».
  A foto continua tendo preferência no arrasto quando está por cima.
- **Filiação:** `scripts/logos/filiacao.py buscar` lê a caixa de informações do artigo da eleição na Wikipédia em inglês
  (candidateN/partyN) e, para quem não está lá, o artigo do próprio candidato (o partido do período que cobre o ano),
  em inglês e depois no idioma do país. Grava `scripts/logos/filiacao-wiki.tsv`; linhas com «manual» na última coluna
  são correções à mão e não são sobrescritas. `montar` converte o artigo do partido na chave da logo (listas de logos,
  manifesto) e grava `public/logos/filiacao.json` `{país: {ano: {NOME: {k, s}}}}`. Independentes ficam de fora.
- **Slide:** sem logo pela chave normal, vale a logo do partido pela filiação; sem logo nenhuma, o círculo mostra a sigla
  do partido (FN, PCP…) em vez do nome da pessoa.
- **Logos automáticas:** `scripts/logos/auto.py` (workflow «Logos automáticas», semanal e à mão) baixa da Wikidata
  (P154, com períodos) ou da caixa de informações a logo dos partidos da filiação que ainda não têm logo para o ano,
  grava o original em `logos-auto/<País>/…` no padrão da pasta do Matheus e a versão do site no manifesto.
  O `logos-importar.py` passa a ler também `logos-auto`, mas só para partidos que a pasta do Matheus não tem: a logo
  dele sempre ganha.
- **Tabela (artefato):** mostra por padrão só o que ainda está sem logo (os candidatos com a logo do partido pela
  filiação saem da lista), tem busca em cada coluna e mostra a filiação de cada candidato.
  `scripts/logos/tabela-filiacao.py` marca a filiação no dados.json da tabela.
