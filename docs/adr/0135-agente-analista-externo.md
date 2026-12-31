# 0135 — Agente «analista externo» e auditoria dos dados

## Contexto
O Matheus pediu um agente simples que olhe o site como um analista de fora: ache eleições com erro (ex.: locais de
votação sem votação) e sugira melhorias para deixar o site mais completo — sem tratar das fotos, que ele faz à mão.

## Decisão
- `scripts/analista/auditoria.py`: varre `public/data` (e as malhas de locais) e escreve um relatório em Markdown por
  tipo de problema: locais do mapa sem resultado ou zerados, estado só com o total, mapa parcial, soma dos municípios
  diferente do total, candidato repetido ou sem partido, Presidente/Governador sem vice, exterior sem país.
  Filtros `--ano` e `--cargo`; `--json` para outros scripts.
- `.claude/agents/analista-externo.md`: roda a auditoria, confere os achados por amostra (falsos positivos), procura a
  causa (script, ADR, fonte) e responde com erros a corrigir, lacunas de dados (e quando chamar o `pesquisador-eleitoral`),
  sugestões de melhoria e os próximos passos. Não muda dados nem código.
