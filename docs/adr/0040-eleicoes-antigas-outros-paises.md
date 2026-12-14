# 0040 — Eleições antigas dos outros países pela Wikipedia

## Contexto
O Matheus pediu, como nos EUA (ADR 0039), as eleições antigas de todos os países pelas páginas da Wikipedia
(es/pt). `scripts/paises/wiki-baixar.py` (fluxo `paises-fontes.yml`, ramo `paises-fontes`) baixou as tabelas de
todas as páginas de eleição presidencial da Argentina (1854–2023), do Peru (1850–2026), do Chile (1830–1988), do
México (1917–1994) e da Espanha (1989 e 1993). Portugal já tinha todas as eleições desde 1975/76.

## Decisão
Só entram os anos com tabela por unidade (província/estado) que não estavam no site:
- Argentina 1916, 1931 e 1951 por província (malhas históricas já usadas em 1922, 1928 e 1958);
- México 1920, 1964, 1970, 1976, 1982 e 1988 por estado;
- Espanha 1989 e 1993 por província (a Wikipedia só dá os partidos que elegeram deputados em cada província; o
  total de válidos da província sai do percentual do mais votado e o resto vai a "Outros").
Nesses anos o explorador fica só no nível de província/estado.

## Consequências
- Chile antes de 1989 e Peru antes de 1931 não têm tabela por província na Wikipedia: ficam de fora.
- Argentina antes de 1916 (colégio eleitoral, voto restrito) fica de fora.
