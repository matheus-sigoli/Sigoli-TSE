# 0131 — Mapas parciais a partir dos SVGs do acervo

## Contexto
O Matheus pôs na pasta «Resultado/Mapas parciais» os mapas de Presidente que ele pintou (SVG, um município por forma, na
cor-base do vencedor ou na faixa do degradê). Pediu para completar o site com eles: onde o site já tem o resultado
(votos ou porcentagem), fica o degradê; onde não tem, entra o vencedor do mapa (mapa parcial, ADR 0121).

## Decisão
- `scripts/mapas-parciais/svg-vencedores.py`: o SVG não traz o código do município. Quando os grupos do Inkscape têm o nome
  do estado, casa estado por estado (Mato Grosso com o MS, Goiás com o TO, o Distrito Federal de antes de 1960 com o RJ);
  senão, o mapa inteiro com ajuste local. Em cada um, alinha o SVG à malha do ano e casa forma e município um a um pela
  menor distância entre os centros (atribuição ótima); longe demais, não casa. Cinza e cores fora da lista não dão vencedor.
  A cor pode trazer a faixa (`PRCON:60` = 60% a 69%), que vira o `f` do mapa parcial.
- `scripts/mapas-parciais/conferir.py`: compara com os municípios que o site já tem com votos — 1945: 214/225; 1950:
  820/842; 1950 Vice: 649/702; 1910: 106/107; 1922: 188/190; 1930: 149/153; 1906, 1918, 1926: todos. As diferenças são
  vizinhos trocados ou fontes diferentes; nesses municípios fica o resultado que o site já tinha.
- `scripts/mapas-parciais/aplicar.py`: põe os novos no arquivo do estado e no br.json (por município ou de resumo), com a
  fonte «Mapa parcial: acervo Sigoli.TSE (mapa do vencedor por município, de Matheus Sigoli)».
- Feitos: Presidente 1902, 1906, 1910, 1918, 1922, 1926, 1930, 1945, 1950 e Vice 1950. Ficaram de fora 1955 e 1960 (o site
  já tem quase todos os municípios, e o degradê desses SVGs não é a paleta do site) e os SVGs sem cor na forma.
