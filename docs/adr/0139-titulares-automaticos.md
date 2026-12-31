# 0139. Titular de fato, automático (Wikidata e listas de governadores da Wikipédia)

Data: 2026-12-31

## Contexto

O titular calculado (ADR 0138) é o vencedor da eleição anterior. Quando ele já tinha saído (renunciou para disputar
outra eleição, morreu, foi deposto ou cassado), quem estava no cargo era outro: Gustavo Krause em Pernambuco em 1986,
Alberto Goldman em São Paulo em 2010. O usuário pediu isso automático, com o motivo, deixando para ele só as fotos.

## Decisão

- Workflow «Titulares do Wikidata» (no GitHub Actions, que alcança os sites; o container do Claude não): baixa do
  Wikidata (CC0) os mandatos de presidente, governador e senador com datas, causa do fim e quem substituiu, as datas
  de morte, e as listas de governadores da Wikipédia em inglês e, para os estados sem lista boa em inglês, em alemão,
  espanhol, francês e italiano (API oficial, com o identificador do projeto). A Wikipédia em português fica de fora.
- `scripts/titulares/montar.py` junta tudo em `data/titulares/mandatos.json`; `scripts/titulares/aplicar.py` acha quem
  estava no cargo na data da eleição e, quando não é o eleito, grava em `data/titulares-automaticos.csv` o nome, o
  partido (da lista, senão da chapa, senão dos nossos dados) e a nota, só com fatos: a data em que assumiu e, quando
  as fontes mostram, morte do eleito (data de morte), saída no 1º semestre de um ano de eleição em que ele foi
  candidato nos nossos dados («deixou o cargo para disputar o Senado»), Revolução de 1930, Estado Novo, golpe de 1964,
  impeachment, renúncia. Sem motivo nas fontes, fica «no lugar de X». Interventores de 1930–35 e 1937–47 aparecem
  como tais. No Senado, o eleito cujo mandato acabou antes da eleição dá lugar a quem o Wikidata diz que o substituiu,
  senão ao 1º suplente da chapa.
- `data/titulares-substituicoes.csv` (manual) continua valendo por cima de tudo. Ordem:
  `SEM_AUTO=1 python3 scripts/titulares.py && python3 scripts/titulares/aplicar.py && python3 scripts/titulares.py`.
- O workflow roda todo mês no main e aplica sozinho; o painel mostra a fonte ao passar o mouse.

## Consequências

Cerca de 200 titulares corrigidos ou preenchidos (180 de governador). Ficam de fora prefeitos (sem fonte estruturada)
e parte dos senadores (o Wikidata tem poucas datas de fim). Antes de 1983 as listas em alemão não ajudam e alguns
estados (Goiás, Pará, Paraíba, Piauí, Sergipe, Guanabara, DF) dependem só do Wikidata, que tem lacunas: nesses casos
continua o titular calculado.
