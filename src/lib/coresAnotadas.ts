/** Cores anotadas na tabela de cores (config/cores-anotadas.json, ADR 0063): por país e pelo nome do partido. */
import anotadas from '@config/cores-anotadas.json';

interface Regra { pais: string; partido: string; cor: string; presidenteAte?: number }
const MAPA = new Map<string, Regra>();
for (const r of anotadas.regras as Regra[]) MAPA.set(`${r.pais}|${r.partido}`, r);

/** cor anotada para o partido nesta eleição (slug), ou null; `presidenteAte`: só nas presidenciais até aquele ano */
export function corAnotada(pais: string, partido: string | null | undefined, slug?: string): string | null {
  if (!partido) return null;
  const r = MAPA.get(`${pais}|${partido.trim()}`);
  if (!r) return null;
  if (r.presidenteAte !== undefined) {
    const m = (slug ?? '').match(/^(\d{4})(-2[tv])?$/);
    return m && Number(m[1]) <= r.presidenteAte ? r.cor : null;
  }
  return r.cor;
}
