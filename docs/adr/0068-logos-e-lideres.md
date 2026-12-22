# 0068 — Logos dos partidos e líderes nos slides

## Contexto
Pedidos: (1) logos dos partidos no lugar dos círculos com a sigla, guardadas por partido e por ano, porque a logo muda; (2) nos slides de eleições legislativas, o nome do líder do partido em destaque e o do partido embaixo (onde iria o vice); (3) coligação com o partido do candidato primeiro, o do vice em segundo, partidos separados por vírgula e federações com «/».

## Decisão
- Logos: `scripts/logos-pastas.py` lista uma pasta por partido de cada país (todos os do Brasil; nos outros, os que tiveram ao menos 1% dos votos do país em alguma eleição), com um `_anos.txt` das eleições em que aparece. O Matheus coloca as logos com o nome do primeiro ano em que valem (`1980.png`, `2003.svg`); `scripts/logos-importar.py` copia para `public/logos/{país}/{partido}/` e gera `public/logos/manifest.json`. O slide usa a mais recente com ano ≤ o da eleição, num círculo branco; sem logo, a sigla na cor do partido.
- Líderes: `scripts/lideres/` baixa (ramo `lideres-fontes`) e lê a caixa de informações da página de cada eleição na Wikipédia em inglês (`leaderN`/`candidateN` × `partyN`) → `config/lideres.json` (Espanha 1977–2026, Reino Unido 2010–2024, Alemanha 1949–2025, Portugal 1975–2025, Japão 2007–2026). Partido sem líder conhecido: o nome do partido, como antes.
- Coligação (`src/lib/coligacao.ts`): «Coligação Nome (PT/PCdoB/PV, PSB, PSOL/REDE, PDT)», na lista do painel e no slide.
- Slide: nome e linha de baixo editáveis por candidato.

## Consequências
- França, Costa Rica e Paraguai ficaram sem líderes: as páginas misturam a eleição presidencial e a legislativa na mesma caixa, e a leitura automática não é confiável.
