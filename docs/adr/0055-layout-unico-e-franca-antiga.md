# 0055 — Layout igual ao do Brasil em todos os países; França antes de 1999; mapa sem faixa cinza

## Contexto
O Matheus pediu: (1) os mapas dos outros países com o mesmo desenho do Brasil; (2) tirar a faixa cinza que aparecia
na beira de dentro dos mapas (o fundo cinza por baixo das áreas, que não o cobrem exatamente); (3) os resultados mais
antigos da França.

## Decisão
- Painel como o do Brasil em todos os países: abas de cargo no topo (Presidente; França: Presidente · Legislativas ·
  Europeias; Portugal: Presidente · Assembleia da República), turnos logo abaixo do título e indicadores
  Comparecimento · Abstenção · Brancos · Nulos (sem eleitorado: Votantes; brancos e nulos juntos quando a fonte junta).
  Os turnos e o tipo de eleição saíram da coluna de filtros.
- `Mapa.tsx`: o fundo (a cidade ou a região por baixo das áreas) não tem mais preenchimento, só o contorno; o cinza
  fica só quando o mapa é de pontos (locais de votação), para a cidade aparecer por baixo deles.
- França:
  - presidenciais 1965–1988 e legislativas 1958–1988 por departamento: CDSP (Sciences Po) por circunscrição, somados
    por departamento (`scripts/franca/antigas.py`); antes de 1968 Seine e Seine-et-Oise e antes de 1976 a Córsega
    pintam os departamentos de hoje (`alias`);
  - presidenciais de 1995 e legislativas de 1993 e 1997 por comuna: arquivos do Ministère de l'Intérieur;
  - europeias antes de 1999: sem fonte aberta por departamento ou comuna.
- Outros países pela Wikipedia: Costa Rica 1953–1982 por província (`scripts/paises/wiki_simples.py`). Uruguai antes
  de 1984 só tem os eleitos por departamento (sem votos), Colômbia antes de 1958 não tem tabela por departamento, e o
  Chile antes de 1989 tem tabelas pelas províncias antigas (anteriores às regiões de 1974), que não existem na malha.
