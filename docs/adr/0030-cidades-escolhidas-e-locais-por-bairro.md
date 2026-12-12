# ADR 0030 — Cidades escolhidas juntas e locais de votação por bairro

- Status: Aceita (amplia as ADRs 0021 e 0025)
- Data: 11/12/2026

## Contexto
A visão por locais de votação do estado (ADR 0025) só se recortava por região do IBGE (meso, micro, imediata…). Pediu-se
ver várias cidades quaisquer juntas, sem precisar de uma região, e partir de bairros escolhidos para os locais de
votação deles.

## Decisão
- **Cidades escolhidas** (`?cids=ibge1,ibge2`): somando 2+ municípios no estado, o painel oferece "Ver estas N cidades
  por bairros" e "por locais de votação". Elas passam a valer como uma região: no seletor aparece "Cidades escolhidas",
  o título lista os nomes e o mapa junta as malhas de cada cidade (`buscarMalhaRegiao`, agora por locais ou bairros).
- Região ou cidades escolhidas também podem ser vistas por **Bairros** (os bairros do IBGE, os distritos da ADR 0028 ou
  os círculos do TSE de cada cidade), com o arquivo de bairros da UF. O estado inteiro por bairros continua fora (pesado).
- **Locais dos bairros escolhidos** (`?bai=id1,id2`): escolhendo 1+ bairros (na cidade ou nas cidades juntas), o painel
  oferece "Ver os locais de votação destes bairros". No nível Locais, o mapa mostra só os locais cujo `idBairro` está
  na lista (as áreas do Atlas que reúnem algum deles também), com o contorno da cidade, e o painel soma o resultado
  deles. "Mostrar todos os locais de votação" desliga o filtro; trocar de nível, região ou cidade também.

## Consequências
- A URL guarda tudo (compartilhável). `cids` só vale no estado (some ao abrir uma cidade) e `bai` só no nível Locais.
