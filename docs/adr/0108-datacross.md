# 0108 — Dados do DataCross

## Contexto
O DataCross (datacross-br.pages.dev, de @datacross_br e @mroctoz) reúne eleições de 1894 a 2026 por estado, município,
zona, bairro e local de votação, com fontes citadas (TREs, Seade, NUPERGS/UFRGS, Diário do Congresso, jornais…). Os
arquivos estão publicados em huggingface.co/datasets/octoz/eledata (votos em pacotes binários colunares, malhas em
FlatGeobuf/PMTiles). O dono do Sigoli.TSE autorizou usar tudo, com os créditos.

## Decisão
- `scripts/datacross_base.py` lê os pacotes (`v/{eleição}.{camada}.bin`: cabeçalho JSON + colunas int32/float32, em
  gzip), as unidades (`v/_u.{camada}.json`) e os nomes (`v/{eleição}.nomes.json`).
- `scripts/datacross-lote.py` monta um lote (eleições × UFs que faltam no site) e `scripts/extrair/datacross.py` grava
  `data/tre/{ano}/{uf}-{cargo}-datacross.csv`, que seguem o caminho de sempre (tre.py, resumo-br, estados, juntos,
  pintam). Linhas que a fonte só dá em porcentagem ou só com o vencedor (coluna `pc`) ficam de fora.
- A fonte de cada arquivo cita o DataCross e a fonte da UF que ele lista (TRE-XX, Seade em SP, NUPERGS no RS).
- Estado que antes só tinha o total (Wikipedia ou oficial): os nomes, vices e coligações de antes ficam, e o total
  oficial continua sendo o do estado (`oficial`), com os municípios do DataCross no mapa.
- Presidente: os municípios entram no `br.json` sem mexer no total nacional.

## Consequências
Lote 1: Governador, Vice-governador, Senador e Presidente de 1945 a 1990 nos estados que faltavam. Ficaram de fora por
enquanto: a República Velha (precisa refazer o ano pelo `republica-velha.sh`), os deputados, os prefeitos, o referendo de
1963, as zonas antigas e os municípios do DataCross que não existem na nossa malha do ano (PR e SC em 1962/1965).
