# 0063 — Cores anotadas pelo usuário

## Contexto
Na tabela "Cores dos partidos — Sigoli.TSE" (todos os partidos dos outros países, `scripts/tabela-cores.ts`), o Matheus
anotou na aba Principais a cor nova de 91 partidos e algumas regras (ex.: "PS como partido principal").

## Decisão
- `config/cores-anotadas.json`: país, partido (o nome da coluna "Partido / sigla"), cor e, se houver, a observação.
  `src/lib/coresAnotadas.ts` aplica por cima da cor do arquivo e da paleta automática em todos os exploradores (simples,
  Espanha, Argentina, México, Portugal).
- Regras: "FR como partido principal (Sergio Massa)" — Unión por la Patria, UNA e Unidos por una Nueva Alternativa com a
  cor da UNA (#8B008B); RN (e FN, o nome antigo): cinza (#555555) nas presidenciais até 2002 e a cor de antes depois.
- As regras de conflito (ADR 0014) continuam: dois concorrentes do mesmo mapa com cores parecidas demais ainda fazem um
  deles trocar (ex.: Cs × PSOE na Espanha; FN × UMP em 2007 e 2012).
