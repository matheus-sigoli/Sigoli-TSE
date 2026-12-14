# 0039 — EUA: presidente de 1824 a 2004 por estado e condado (Wikipedia)

## Contexto
O site tinha 2008–2024 (DRA/VEST, até o distrito de votação). Antes de 2008 não há base aberta por distrito; o Dave's
Redistricting só tem dados antigos em mapas montados pela comunidade (exportados pela conta do usuário). A Wikipedia em
inglês tem, para quase todas as eleições, a tabela de resultados por estado (página nacional) e a tabela por condado
(página "{ano} United States presidential election in {estado}").

## Decisão
- `scripts/eua/wiki-baixar.py` (fluxo `eua-fontes.yml`, porque daqui não se alcança a Wikipedia) baixa as tabelas pela
  API e grava no branch `eua-fontes`; `scripts/eua/wiki-montar.py` monta `public/data/us/presidente/{ano}.json` de 1824
  a 2004.
- O formato de 2008–2024 foi generalizado para N candidatos: `cands` com `k`, `n`, `s` e `cor` (fora de D e R), votos
  `[total, v1..vN]`, estados `[total, v1..vN, delegados1..N]`, `deleg` por candidato. Candidatos: quem teve delegado ou
  ≥ 0,5% do voto popular; o resto vai a "Outros".
- Os condados são ligados aos FIPS de 2020 pelo nome (com tabela de nomes antigos: Dade → Miami-Dade, Shannon → Oglala
  Lakota, Nansemond → Suffolk, Princess Anne → Virginia Beach etc.). Os sem par ficam listados no rodapé do estado.
- Antes de 2008 não há nível de distrito de votação; o seletor de ano virou lista.

## Consequências
- Condados extintos sem sucessor claro ficam de fora; condados criados depois ficam em branco no ano.
- Nos anos até 1864 alguns estados escolhiam delegados pelo legislativo: a soma nacional de delegados pode ficar abaixo
  do total oficial.
- Precinct-level antes de 2008 (DRA) depende de exportações feitas na conta do usuário.
