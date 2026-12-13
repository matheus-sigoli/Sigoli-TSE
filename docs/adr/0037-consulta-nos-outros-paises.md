# 0037 — Ferramentas de consulta do Brasil nos outros países; Tocantins 1988

## Contexto
O Matheus pediu as funções de consulta do mapa do Brasil ("Somar vários", ver os escolhidos num nível mais fino e o
resto) em todos os outros países, e o Governador do Tocantins de 1988, que entrou no acervo.

## Decisão
- `src/components/Consulta.tsx` reúne as ferramentas e é usado por todos os exploradores dos outros países
  (Espanha, Argentina, EUA, Portugal, México, Chile e Peru):
  - "Somar vários": cada toque põe ou tira da soma, para o celular, onde não há shift.
  - Busca da área pelo nome no nível que está no mapa.
  - Tema claro e cores para daltonismo, autor e apoio, como no Brasil.
- **Escolhidos num nível mais fino** (`?so=ids`): com áreas selecionadas, o painel oferece "Ver estes N … por …"
  (estados → municípios/condados, municípios → seções, concelhos → freguesias, regiões → comunas, províncias → distritos).
  - O mapa mostra só as áreas de dentro das escolhidas, enquadrado nelas, e o painel soma tudo.
  - "Mostrar todos" volta ao mapa inteiro.
  - Nas seções do México, a malha de cada estado traz o município de cada seção (`properties.m`).
- **Tocantins 1988** (`/1988/to/governador`): a tabela do acervo (imagem) foi transcrita em `scripts/extrair/to-1988.py`.
  - Cada linha confere com a coluna Total da própria tabela e com os totais do estado.
  - O Tocantins passa a ser estado próprio desde 1988: no mapa (`malha-ano.mjs`) e na UF da época (`ufDoIbge`).
    Antes de 1988 continua dentro de Goiás.
  - Os 19 municípios instalados só em 1989 voltam à origem no mapa de 1988 (`fusoes.mjs`, `desdeAno: 1988`).
