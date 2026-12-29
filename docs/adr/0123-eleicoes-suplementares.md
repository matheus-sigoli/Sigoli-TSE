# 0123 — Eleições suplementares de Governador e Senador

## Contexto
Os arquivos do TSE de cada eleição geral trazem também as eleições suplementares do mesmo mandato (até aqui o site as
filtrava fora pela data). Nas eleições estaduais são quatro: Governador do Amazonas (6 e 27 de agosto de 2017),
Governador do Tocantins (3 e 24 de junho de 2018), Senador de Mato Grosso (15 de novembro de 2020) e Governador de
Roraima (21 de junho de 2026).

## Decisão
- Cargos próprios, `governador-suplementar` e `senador-suplementar`, no ano em que a eleição aconteceu (2018 já tem o
  Governador de outubro, por isso o cargo à parte). `SUPLEMENTARES` (src/lib/dominio.ts) diz a UF, os turnos e as datas;
  só a página da UF existe, sem a do Brasil. 2017 entra na lista de anos como "Eleição Suplementar 2017".
- Por município: `scripts/ano-tse.mjs --ano 2017 --suplementar --arquivos 2014` (mesmas contas do ano normal, só com as
  linhas da data da suplementar; não mexe no municipios.json, no meta.json nem no resumo do ano).
- Zona, zona da cidade, bairro e local: `scripts/suplementar-secoes.mjs` soma a votação por seção (aptos e local de
  cada seção do detalhe por seção). Os locais, os bairros e as áreas das zonas são os do cadastro mais próximo que o
  site já tem (`geo`: 2014 para AM 2017, cujas zonas são as de 2014; 2018 para TO 2018; 2022 para MT 2020; 2026 para RR), casados pelo código do local
  (município, zona e número); o rodapé do mapa diz isso. Local que não está no cadastro conta na zona, mas fica sem ponto.
- Workflow "Dados das eleições suplementares" (.github/workflows/dados-suplementares.yml).

- O TSE não publica a votação por seção do AM 2017 e do TO 2018 (nem nos arquivos de 2014, nem em arquivos de 2017):
  essas duas ficam com municípios e zonas (`ano-tse.mjs --suplementar --zonas`, pela votação por município e zona),
  sem bairros e locais (`semLocais`).
- RR 2026: o mais votado (Arthur Henrique, PL) está com os votos "Anulado sub judice" nos arquivos do TSE; fica como os
  outros impugnados do site (fora dos válidos, somado quando o usuário pede).

## Fora, por ora
As suplementares municipais (Prefeito), centenas por ciclo, cada uma numa cidade e numa data.
