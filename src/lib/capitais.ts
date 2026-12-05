/**
 * Capitais por ano (ADR 0024): a do estado e a do país na época da eleição, para o contador "Vencedor em N municípios
 * + Capital". Código do IBGE do município de hoje que era a sede (as malhas antigas usam esse código).
 */
const HOJE: Record<string, string> = {
  ac: '1200401', al: '2704302', am: '1302603', ap: '1600303', ba: '2927408', ce: '2304400', df: '5300108', es: '3205309',
  go: '5208707', ma: '2111300', mg: '3106200', ms: '5002704', mt: '5103403', pa: '1501402', pb: '2507507', pe: '2611606',
  pi: '2211001', pr: '4106902', rj: '3304557', rn: '2408102', ro: '1100205', rr: '1400100', rs: '4314902', sc: '4205407',
  se: '2800308', sp: '3550308', to: '1721000',
};

/** capital do estado no ano (null onde não se aplica: o DF, a cidade do Rio quando era o Distrito Federal) */
export function capitalDoEstado(uf: string, ano: number): string | null {
  if (uf === 'df') return null;
  if (uf === 'mg' && ano < 1897) return '3146107'; // Ouro Preto (Belo Horizonte desde dez/1897)
  if (uf === 'go' && ano < 1937) return '5208905'; // Cidade de Goiás (Goiânia desde 1937)
  if (uf === 'rj' && ano < 1975) return ano >= 1894 && ano < 1903 ? '3303906' : '3303302'; // Petrópolis (1894–1903) e Niterói
  if (uf === 'pi' && ano < 1852) return '2207009'; // Oeiras
  if (uf === 'se' && ano < 1855) return '2806701'; // São Cristóvão
  if (uf === 'to' && ano < 1990) return '1713205'; // Miracema do Tocantins, capital provisória (Palmas desde 1990)
  return HOJE[uf] ?? null;
}

/** capital do país no ano: o Rio até 1960, depois Brasília */
export function capitalDoPais(ano: number): { ibge: string; nome: string } {
  return ano < 1960 ? { ibge: '3304557', nome: 'Rio de Janeiro' } : { ibge: '5300108', nome: 'Brasília' };
}
