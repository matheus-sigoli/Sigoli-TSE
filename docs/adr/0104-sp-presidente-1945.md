# 0104 — Presidente 1945 na cidade de São Paulo, por subdistrito

## Contexto
O Matheus pôs na pasta RESULTADOS `presidente-1945-em-sao-paulo-por-zonas-eleitorais.csv`: 37 subdistritos da capital
(códigos 35503080001…041, sem 010, 017, 028 e 029), com os votos válidos e os de cada candidato (sem eleitorado,
brancos e nulos). Em 1945 o site só tem Presidente por estado (e a Paraíba por município); São Paulo não tem dado
por município.

## Decisão
- `scripts/sp-presidente-1945.py` desenha os subdistritos com a malha de 1953 do acervo (ADR 0101), pelo nome; as
  unidades que juntam dois subdistritos de 1953 ("Jardim Paulista e Cerqueira César", "Liberdade e Aclimação") usam os
  dois, "Baquirivu (São Miguel)" usa São Miguel Paulista. Os 10 subdistritos de 1953 sem dado (Parelheiros, Capela do
  Socorro, Itaquera, Perus, Pirituba, Jaraguá, Vila Madalena, Vila Alpina, Vila Bela, Vila Califórnia) entram sem cor.
  A soma dos candidatos confere com os votos válidos de cada linha.
- `anos.ts`: 1945 ganha `cidadeMunicipal` de São Paulo só para Presidente. Como o cargo não é municipal e o estado
  existe (diferente da Guanabara), o estado abre normal, sem "Zonas", e a cidade abre ao clicar em São Paulo
  (`soCidadeHist` no Explorador; `temZonas` devolve falso para o estado).
- O aviso do painel diz que são 37 subdistritos e que o total de São Paulo no mapa do Brasil é o do estado.

## Consequências
- 2 arquivos novos no Worker de dados.
