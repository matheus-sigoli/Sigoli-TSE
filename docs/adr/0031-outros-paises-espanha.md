# ADR 0031 — Outros países: Espanha (Congreso de los Diputados, 1977–2026)

- Status: Aceita
- Data: 12/12/2026

## Contexto
O site era só do Brasil. Pediu-se juntar os anos por país na página inicial e começar outros países pela Espanha, de
1977 a 2026, com o El País e o worldelect.online como referência.

## Decisão
- **Página inicial**: "Outras eleições" ganha abas por país (Brasil | Espanha, `AbasPaises.tsx`); `#espanha` abre a aba.
- **Rotas próprias**: `/espanha/{eleição}?onde={província ou comunidade}` (a sigla "es" já é o Espírito Santo; o recorte vai no parâmetro desde 12/2026, pelo limite de arquivos do Worker). A eleição é
  `AAAA-MM` (2019 teve duas). Comunidades só as de várias províncias (as outras são a própria província).
- **Explorador próprio** (`ExploradorEspanha.tsx`), com o mesmo `Mapa`, as mesmas cores (ADR 0004/0014), a gaveta do
  celular e as barras arrastáveis. Ver por **Municípios** ou **Províncias** (circunscrições); painel com votos, % sobre
  os votos válidos (candidaturas + brancos, como na Espanha), **cadeiras** (barra com a maioria absoluta, 176) e
  "Vencedor em N municípios"; foco no partido com "Degradê do %" ou "Só onde venceu"; shift + clique soma.
- **Dados** (Ministerio del Interior): microdados do infoelectoral (1977–2019, escrutínio definitivo, via
  JaimeObregon/infoelectoral) e a API pública da página oficial do 29-N (2026 provisório e o 2023 definitivo que ela traz
  para comparar), baixada pelo workflow `espanha-fontes.yml` para o ramo `espanha-fontes`. `scripts/espanha/montar.py`
  gera `/data/es/congreso/{eleição}.json` (municípios, províncias com cadeiras, Espanha) e os nomes dos municípios.
- **Famílias de partidos** (`scripts/espanha/partidos.py`): as candidaturas regionais somam na família (PSC no PSOE,
  confluências no Podemos, CiU→Junts, HB→EH Bildu…), com uma cor por família (`ES_CORES`) e o rótulo da época.
  As cores entram no sistema do Brasil com o prefixo "ES" (`registrarCoresPais`).
- **Malha**: IGN pelo es-atlas 0.6.0 (`scripts/espanha/malha.py`), com as Canárias deslocadas para perto da península e
  sem Gibraltar. Município sem área na malha atual (fundido depois) fica fora do mapa, mas entra nos totais.
- 1989 e 1993 ficam "Em breve": os microdados não estão no acervo e o servidor do Ministerio recusou o download.

## Consequências
- O voto do exterior (CERA) entra nos totais da província e da Espanha, não nos municípios.
- 2026 é provisório até o escrutínio definitivo; quando sair, troca-se a fonte e o selo some.

## Adendo (12/2026): malha municipal do geoBoundaries
A malha passou a ser a do geoBoundaries ESP ADM3 (IGN 2018, CC BY 4.0, enviada pelo Matheus), com o detalhe completo
dos municípios: `scripts/paises/malha-espanha.mjs`. Como o geoBoundaries só traz o nome, o código INE de cada polígono
vem do es-atlas (mesmo nome entre os municípios vizinhos; senão, o que contém o ponto interno). A Espanha inteira usa
`/geo/es/espanha.json` (detalhe médio, ~250 m); a comunidade ou província abre `/geo/es/cc/{cc}.json` (~30 m).
Ficam de fora só 17 municípios criados depois de 2018, cujos votos (0,03–0,05%) continuam nos totais.
