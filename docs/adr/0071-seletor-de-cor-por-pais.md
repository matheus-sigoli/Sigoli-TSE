# 0071 — Seletor de cor: cores do país e código hexadecimal

## Contexto
Nos outros países, o seletor de cor mostrava a tabela de partidos do Brasil. O Matheus quer as cores do próprio país e poder escolher qualquer cor pelo código hexadecimal, com o degradê no padrão do site.

## Decisão
- Nos outros países, o seletor mostra a cor atual e as cores dos partidos do país: as dos partidos da eleição na tela e as anotadas para o país em `config/cores-anotadas.json` (ADR 0063). No Brasil, continua a tabela do Brasil.
- Em todos: «Cor pelo código hexadecimal» (campo de texto e seletor do navegador), com o degradê gerado por `gerarFaixas` — o mesmo das cores da tabela (mais clara nas faixas baixas, mais escura nas altas). A escolha fica no navegador, como as outras.
- Costa Rica: Pueblo Soberano (PPSO) com #0CA3B5.
