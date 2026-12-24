# 0078 — Colômbia: Senado, Câmara, governador, prefeito, assembleia e concejo (CEDAE)

## Contexto
O CEDAE da Registraduría publica, no espelho da Datasketch (cedae.datasketch.co), os resultados por município de todas as
eleições ordinárias de 1958 a 2019. O site só tinha a presidencial.

## Decisão
- `.github/workflows/co-cedae-cargos.yml` baixa os 99 CSV (lista em `scripts/paises/co-cedae-cargos.txt`) para o ramo
  `co-cedae-fontes`, comprimidos; `scripts/colombia/cargos.py` monta `public/data/co/{senado,camara,governador,prefeito,
  assembleia,concejo}/{sen,cam,gob,alc,asa,con}-ANO.json` no formato do explorador simples, com os cargos como abas
  (como na França).
- Votos somados por código de partido (legenda + preferenciais). Senado: só a circunscrição nacional (até 1990, a
  departamental); Câmara: só a departamental. Governador e prefeito: o voto do candidato vai para o partido ou coalizão;
  coalizão sem nome na fonte leva o nome do candidato quando o código é de um só.
- Quem vence em algum município ou departamento nunca é juntado. Os pequenos que não vencem em lugar nenhum (< 0,5%) vão
  para «Outros», marcado `ag` (novo em `CandidatoSimples`): aparece no painel, mas `vencedorSimples` o ignora, para a soma
  de vários pequenos não passar na frente do vencedor. O que a fonte já junta («otros partidos o movimientos», «resto de
  votación») fica em «Outros movimentos», que pode vencer.
- Datas que faltam ou vêm trocadas na fonte (1968–1980; Congresso de 1990, 2010 e 2014; concejo 2003) corrigidas à mão.
