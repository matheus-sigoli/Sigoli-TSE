# Pesquisa de resultados eleitorais — plano

Objetivo: ter no Sigoli.TSE todos os resultados possíveis das eleições brasileiras — governador, vice-governador,
senador, deputados, presidente e prefeito — com fonte para cada número. O agente `pesquisador-eleitoral`
(`.claude/agents/pesquisador-eleitoral.md`) faz a busca de uma lacuna por vez; quem decide o que entra no site é o
Matheus.

## O que falta
`data/lacunas.md` (refazer com `python3 scripts/lacunas.py`): por ano e cargo, os estados com mapa por município, só com
o total e sem dados. Em resumo (dez./2026):
- **Senador 1945–1990**: o maior buraco — na maioria dos anos só 2 a 11 estados.
- **Governador 1947–1965**: todos os estados que votaram têm ao menos o total (Wikipedia, ADR 0087); falta o resultado
  por município em boa parte (11 de 20 em 1947, 12 de 20 em 1950...).
- **Vice-governador** (eleito à parte até 1965): poucos estados.
- **Deputados** antes de 1994: quase nada.
- **Eleições indiretas** (1964–1985): presidente no Colégio Eleitoral e senadores biônicos (1978).

## Fontes, por prioridade
1. **TSE — Biblioteca Digital** (bibliotecadigital.tse.jus.br): a série impressa «Dados Estatísticos — eleições federal,
   estadual e municipal realizadas no Brasil a partir de 1945», em PDF (OCR irregular: conferir os totais). É a fonte
   oficial de 1945 a 1990, por estado e, em alguns volumes, por município. Também a revista «Paraná Eleitoral»
   (TRE-PR), com o «Atlas Eleitoral do Paraná — eleições para governador 1945–1982», por município.
2. **TSE — Repositório de Dados Eleitorais** e a consulta de eleitos de 1945 a 1990 (também nas páginas «Eleições
   anteriores» dos TREs): confirma eleitos, partidos e datas.
3. **TREs**: memória e estatística eleitoral (TRE-PB, TRE-RS, TRE-MG, TRE-SP, TRE-PR...), atas de apuração.
4. **IBGE — Anuário Estatístico do Brasil** (biblioteca.ibge.gov.br): resultados por estado.
5. **Jornais** — Hemeroteca Digital Brasileira (Biblioteca Nacional; os PDFs das edições têm texto): resultado final e,
   muitas vezes, por município, nos dias depois da apuração. Acervos de Folha, Estadão e O Globo pedem assinatura:
   usar só o que abrir sem contornar.
6. **Secundárias**: Wikipedia (já usada para o total do governador), CPDOC/FGV, livros e teses — para conferir.

## Como trabalhar
1. Escolher uma lacuna em `data/lacunas.md` (ex.: «Senador 1962, Paraná»).
2. Pedir ao agente: «pesquise Senador 1962 no Paraná, por estado e por município».
3. O agente devolve as linhas no formato de `data/oficial/{ano}.csv` (e por município em `data/pesquisa/`), com a fonte
   de cada linha.
4. Conferir (soma dos municípios = total do estado; eleito bate com a consulta de eleitos do TSE) e rodar o pipeline:
   `oficial.py → resumo-br.mjs → estados.py → juntos.py → pintam.mjs` (como no ADR 0087).
5. Refazer `data/lacunas.md`.

## Regras
- Nada de número sem fonte, nem estimativa. Discordância entre fontes: vale a oficial, e a outra fica anotada.
- PDFs grandes ficam fora do git (só os números extraídos e a referência).
- Respeitar paywall, login, CAPTCHA, robots e «noai».
