# 0145 — Senado no slide, infobox novo do mapa da Wikipédia e fotos do TSE para os candidatos menores

Data: 2027-01-01 · Status: aceita

## Senado no slide
- A linha abaixo do nome traz os suplentes: «Suplentes: Carlos Ramiro e Ari Fernandes (PT)» quando são do mesmo partido,
  «Suplentes: Zulaie Cobra (PSDB) e Natanael Miranda dos Anjos (PFL)» quando são de partidos diferentes.
- No canto do titular vai o **governador eleito** na mesma eleição (2º turno, se houve; «Governador eleito»), com a foto
  dele do acervo. Sem governador eleito nos dados (eleição indireta, ano sem eleição para governador), o canto fica vazio.
- Eleição de duas vagas: a opção «Só o mais votado» faz o 1º slide só com o mais votado do recorte e o mapa ocupando o
  resto; o 2º é o slide completo de sempre. O arquivo baixado leva «-mais-votado».

## Infobox do mapa da Wikipédia
Segue o modelo do diretor («Sugestão de Infobox.svg»): no canto de cima à esquerda, com o mapa do estado à direita dele;
cada candidato que venceu em algum lugar numa pílula (nome, partido, % no recorte, quantos municípios ou locais venceu),
as cores das faixas que ele pinta em cima, a barra da % sobre fundo hachurado embaixo; no pé, «Principal: resultado dos
N municípios/locais de votação», «Destaques: resultado por …» e a % dos outros candidatos.

## Fotos do TSE
`scripts/fotos-tse.mjs` (workflow «Fotos do TSE», manual) baixa as fotos oficiais de candidatura do Portal de Dados
Abertos do TSE (licença CC-BY, 2006 em diante) só para quem não foi eleito nem ficou entre os 3 mais votados
(presidente, governador e senador): os relevantes o diretor faz no Drive. Ficam em `public/fotos-tse/` com índice
próprio (o `fotos-drive.mjs` limpa `public/fotos/`). Em `acharFoto` a foto do TSE perde para qualquer foto do Drive. O
slide leva «Fotos dos candidatos menores: TSE (CC-BY)» quando usa alguma; no painel, a foto tem o crédito no título.
