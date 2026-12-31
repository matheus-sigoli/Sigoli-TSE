# 0133 — Senador de MG em 1982 (livro do TRE-MG por OCR), DF/Guanabara e arquivos dos TREs

## Contexto
O Matheus pôs na pasta Resultado o livro escaneado do TRE-MG com os boletins de 1982 por município (380 páginas, dois
municípios por página) e pediu para completar o site com o que há na pasta e com o que o buscador eleitoral achar nos
TREs, no TSE e nas hemerotecas (República Populista).

## Decisão
- `scripts/extrair/mg1982-senador.py`: duas leituras do Tesseract (300 dpi psm 4 e 400 dpi psm 6). O município sai do
  resultado de Governador que o site já tem (votos de Tancredo e Eliseu) ou do nome. Um boletim só entra se candidatos +
  brancos + nulos fecharem com o comparecimento (lido e conferido com o Governador). Se um único número não foi lido,
  ele vem dessa conta, com aviso no município. Resultado: 432 de 722 municípios (395 exatos, 37 com um número da conta).
  O total do estado é a soma deles (o painel avisa que a votação localizada é parcial).
- DF (até 1960) e Guanabara (1960–1975) têm um só município: onde o site só tinha o total do estado, o mesmo resultado
  vai para a cidade do Rio (Senador DF 1945–1958, Governador GB 1960 e 1965, Senador e Vice-Governador GB 1962).
- `.github/workflows/tre-fontes.yml` baixa os arquivos listados em `scripts/tre-fontes/lista.txt` (achados pelo buscador)
  para o ramo `tre-fontes`: TRE-PR 1945, 1950 (inclusive por zona e município) e 1954, TRE-CE 1945, 1947 e 1962,
  TRE-GO 1958, TRE-AL 1950. O do TRE-ES (1962) recusou.
