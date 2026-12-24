# 0076 — Logos de coligações e logos enviadas pela tabela

## Contexto
A tabela «Cores e logos dos partidos» (artefato) passou a receber logos: instalada como app, grava direto na pasta
«Cores e logos\Logos» no padrão de nomes; fora do app, guarda numa fila (banco e arquivos do artefato). O Matheus mandou
logos de partidos e das coligações de Presidente (Brasil Novo, Frente Brasil Popular, Coligação Lula Presidente…), estas
com o nome que o TSE dá à coligação.

## Decisão
- O importador grava cada chave também em maiúsculas com os espaços juntados («Coligação  Lula Presidente» =
  «COLIGAÇÃO LULA PRESIDENTE») e, no mesmo período, põe por último o arquivo mais novo, que é o que o slide usa.
- No slide do Brasil, a logo da coligação do candidato (`logoCol`, o nome da coligação normalizado) vale no lugar da do partido
  quando existe para o ano; senão, a do partido.
- `PSD41` é o PSD de número 41 (1987–2003).
