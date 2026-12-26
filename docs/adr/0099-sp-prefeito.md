# 0099 — Prefeito de São Paulo, 1953–1992, por zona e distrito da época

## Contexto
O Matheus passou a planilha "São Paulo - Municipal" do acervo (Google Sheets, créditos: Politicando o Brasil), com as
eleições para prefeito da capital paulista de 1953 a 1992, e pediu o mapa da cidade por distrito e/ou zona eleitoral,
conforme o que cada ano traz. O site só tinha eleições municipais de 2000 em diante, todas do país inteiro (um arquivo
por cidade, cadastro de bairros e locais do TSE). Não havia como mostrar a eleição de uma cidade só num ano antigo, e
1955, 1965 e 1988 já existiam como anos de eleição geral.

O que cada aba traz:

| Aba | Cargos | Detalhe | Fonte citada na aba |
|---|---|---|---|
| 1953 | Prefeito e Vice (eleição própria) | 49 distritos/subdistritos em 6 zonas | livro "Voto é Memória"; total final do TRE |
| 1955 (suplementar) | Prefeito e Vice | 49 distritos/subdistritos em 6 zonas | idem |
| 1957 | Prefeito e Vice | 69 distritos/subdistritos em 6 zonas | idem |
| 1961 | Prefeito e Vice | 105 distritos/subdistritos, sem zona | idem |
| 1965 | Prefeito e Vice | só o total da cidade (TRE-SP); por zona só votantes | livro "Voto é Memória" |
| 1985 | Prefeito (vice na chapa) | 176 distritos/subdistritos em 35 zonas | Informações Eleitorais, SEADE/SP |
| 1988 | Prefeito | 35 zonas | SEADE/SP |
| 1992 | Prefeito, 1º e 2º turno | 35 zonas | SEADE/SP |

## Decisão
- **Cargo novo `vice-prefeito`** (municipal, turno único), como o `vice-governador`: só nos anos em que o vice era
  votado à parte (1953–1965).
- **`cidadeMunicipal` em `src/lib/anos.ts`**: o ano diz a cidade (UF e IBGE) e os níveis da fonte
  (`zonas`, `bairros`). Para os cargos municipais desse ano: a rota só existe no estado da cidade
  (`/1953/sp/prefeito`), a página abre direto na visão da cidade (como o DF), "Ver por" só mostra os níveis da fonte
  (o nível `bairros` aparece como "Distritos"), não há Brasil, estado, bairros nem locais do TSE. Sem níveis (1965),
  só o total da cidade no mapa do estado. Anos novos: 1953, 1957, 1961, 1985 e 1992; 1955, 1965 e 1988 ganham Prefeito
  (e Vice) ao lado dos cargos que já tinham. O seletor de ano mostra 1955, 1965 e 1988 nas duas listas (Gerais e
  Municipais).
- **Um arquivo de resultado por cargo e turno** (`/data/{ano}/{cargo}/{turno}/cidade/3550308.json`, o formato da
  cidade nas municipais), com as zonas (`3550308-{zona}`) e os distritos da época (`3550308-d-...`) juntos, e
  `nomes` (nome de cada unidade), `notas` (o que cada área reúne e de onde vem o desenho), `aviso` (o total final
  quando a soma das áreas não fecha com ele), `malha` e `detalhe` (rodapé e subtítulo).
- **Áreas montadas com as malhas que o site já tem** (`/geo/{ano}/cidade/3550308.json`: polígono da base → unidade;
  `lib/dados.ts` une os polígonos com `trocarIds`, o mesmo das áreas de locais de outros anos):
  - distritos/subdistritos da época → os 96 distritos do IBGE (Censo 2022, `/geo/bairros/sp/3550308.json`): pelo nome
    (com os nomes atuais: Penha de França → Penha, São Miguel Paulista → São Miguel, Nossa Senhora do Ó → Freguesia
    do Ó, Capela do Socorro → Socorro; "Vila Carrão" → Carrão); sem o nome, pelo bairro dos locais de votação de 2024
    com esse nome (o distrito com mais eleitores), desde que caia na zona da época (1985: o polígono da zona de 1994;
    1953–1957: perto dos distritos da mesma zona já casados pelo nome). Unidades que caem no mesmo distrito são
    somadas numa área só (o nome mostra todas: "Aclimação + Liberdade"). Osasco, subdistrito da capital até 1962,
    usa o município de Osasco de hoje. O que não casa (Ibirapuera, Congonhas, Pacaembu, Vila Buarque…) entra na soma da
    cidade, sem área no mapa; a lista está em `data/sp-prefeito/conferencia.txt`.
  - zonas de 1953–1957 (6 zonas que eram grupos de subdistritos, sem relação com as zonas 1–6 de hoje): a união dos
    distritos dos seus subdistritos.
  - zonas de 1985–1992 (**substituído pela ADR 0100**: agora a malha das zonas da época do acervo, "Malha SP (1985 a
    1992).svg"): os polígonos das zonas de 1994 (as mais antigas do site, mesma numeração, elas mesmas refeitas do desenho de 1998 pela ADR 0097; o rodapé diz que são posteriores à eleição). As
    zonas 371 a 376, criadas depois de 1992, ficam sem cor.
- Dados reproduzíveis: as abas da planilha estão em `data/sp-prefeito/*.json` e `scripts/sp-prefeito.py` gera tudo e
  a conferência.

## Consequências
- 31 arquivos novos no Worker de dados (12 de resultado da cidade, 2 do estado em 1965, 7 descrições de áreas, 5
  `malhas.json` vazios e 5 `municipios.json` dos anos novos, copiados do ano mais próximo).
- Somas: as zonas fecham com a soma dos seus distritos em todos os anos; em 1985, 1988 e 1992 a soma fecha com o total
  da planilha. Em 1953–1961 a votação por distrito do livro difere do total final do TRE (e às vezes do "TOTAL
  (Parcial)" da própria aba); o painel mostra a soma das áreas e o aviso dá o total final.
- O casamento por bairro dos locais de 2024 é aproximado (bairros de mesmo nome em pontos diferentes da cidade); os
  limites dos distritos são os de 2022.
