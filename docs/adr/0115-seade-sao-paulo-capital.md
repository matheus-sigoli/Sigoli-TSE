# 0115 — Cidade de São Paulo por distrito e zona (Fundação Seade)

## Contexto
O autor exportou do Seade (produtos.seade.gov.br/produtos/moveleitoral) as votações da capital por zona eleitoral (35 zonas,
1974–1992; 41 em 1994–1996) e por distrito/subdistrito (1974–1985), além de 1986 e 1990 por município. As zonas que o site
já tinha (DataCross, que também vem do Seade) batem voto a voto; faltavam o Governador de 1986 por zona e os distritos.

## Decisão
- `scripts/seade-sp-capital.py`: distritos de 1974, 1978 e 1982 (Senador; Governador em 1982) casados com os distritos
  atuais do IBGE pelo nome (como a ADR 0099 fez com 1985; para nomes que faltam, o bairro dos locais de votação de 1998 a
  2024, com ¾ dos locais num distrito só). Os que caem no mesmo distrito atual são somados; os sem par ficam fora do mapa
  por distrito (7–11% dos votos), listados no aviso. A cidade (`cidade/3550308.json`) tem também as 35 zonas, na malha de
  1985–1992 do acervo. Os totais das zonas e dos distritos batem com o da capital.
- Governador de 1986 por zona: as zonas da capital do Seade e os outros municípios inteiros.
- Cargo não municipal com cidade da época (`cidadeMunicipal` com `cargos`): se o ano tem zonas do estado para o cargo, elas
  continuam no estado; só a capital abre a visão da cidade (antes, como em 1945, o estado ficava sem zonas).
- Afif (1990) e Marin (1986, fora da capital): a conta do Seade (comparecimento − brancos − nulos − demais candidatos)
  precisa de brancos e nulos por município, que as planilhas não trazem; ficam como estavam.
