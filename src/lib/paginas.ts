import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ELEICOES, cidadesHistoricas, prefeitosDataCross, soEstados, temCargo, temPaginaUf } from '@/lib/anos';
import { CARGOS, UFS, UFS_EXTINTAS, abrangenciaValida, ehSuplementar } from '@/lib/dominio';

/** endereço oficial do site (ADR 0141): o da Cloudflare; o da Vercel ficou para trás */
export const SITE_URL = 'https://sigoli-tse.dev-matheussigoli.workers.dev';

export type Params = { ano: string; abr: string; cargo: string };
/** Anos no ar (src/lib/anos.ts, ADR 0015) × cargos × abrangências (na República Velha, só as UFs com arquivo: ADR 0098). */
export const ANOS = ELEICOES.filter((e) => e.disponivel).map((e) => String(e.ano));

export function paginasEleicoes(): Params[] {
  const abrs = ['br', 'exterior', ...Object.keys(UFS), ...Object.keys(UFS_EXTINTAS)];
  // eleição antiga de uma cidade só (ADR 0099, 0100): o cargo municipal só na página do estado das cidades; a UF extinta
  // (Guanabara) só no ano e cargo da cidade dela
  const daCidade = (ano: string, c: (typeof CARGOS)[number], a: string) => {
    const hs = cidadesHistoricas(Number(ano), c.slug);
    // a Guanabara também nos cargos que têm o arquivo dela (a cidade do Rio separada do estado, ADR 0119)
    if (a in UFS_EXTINTAS) return hs.some((h) => h.uf === a) || existsSync(join(process.cwd(), 'public/data', ano, c.slug, '1', `${a}.json`));
    // Prefeitos antigos do DataCross (ADR 0112): também os estados e o Brasil que têm o arquivo do ano
    return !c.municipal || !hs.length || hs.some((h) => h.uf === a) || (c.slug === 'prefeito' && prefeitosDataCross(Number(ano), a));
  };
  return ANOS.flatMap((ano) => CARGOS.filter((c) => temCargo(Number(ano), c.slug)).flatMap((c) => abrs.filter((a) => abrangenciaValida(a, c) && (a === 'br' ? !ehSuplementar(c.slug) : !soEstados(Number(ano), c.slug) && temPaginaUf(Number(ano), c.slug, a)) && daCidade(ano, c, a)).map((abr) => ({ ano, abr, cargo: c.slug }))));
}


/** o que a página tem de verdade, lido do arquivo (ADR 0141): para a descrição não prometer «município por município»
 * onde só há o total do estado, o vencedor ou o resultado por estado */
export function resumoDaPagina(ano: string, cargo: string, abr: string): { detalhe: string; fonte: string } {
  const f = join(process.cwd(), 'public/data', ano, cargo, '1', `${abr}.json`);
  const fonteP = Number(ano) >= 1994 ? 'TSE' : 'acervo Sigoli.TSE';
  if (!existsSync(f)) return { detalhe: 'município por município', fonte: fonteP };
  try {
    const d = JSON.parse(readFileSync(f, 'utf8')) as { fonte?: string; soEstados?: boolean; resumo?: boolean; mun?: Record<string, { q?: string }> };
    let fonte = (d.fonte ?? '').replace(/^Mapa parcial: /, '').replace(/"/g, '').split(/ \(| · | — |, /)[0].trim();
    if (!fonte || /^Planilha/.test(fonte)) fonte = /^Planilha/.test(fonte) ? 'acervo Sigoli.TSE' : fonteP;
    if (d.soEstados) return { detalhe: 'por estado', fonte };
    if (d.resumo) return { detalhe: abr === 'br' ? 'por estado e município' : 'com o vencedor por município', fonte };
    const mun = Object.values(d.mun ?? {});
    if (!mun.length) return { detalhe: 'com o total do estado', fonte };
    if (mun.some((m) => m && m.q) && !mun.some((m) => m && !m.q)) return { detalhe: 'com mapa parcial por município', fonte };
    if (/zona eleitoral/.test(d.fonte ?? '')) return { detalhe: 'por zona eleitoral', fonte };
    return { detalhe: 'município por município', fonte };
  } catch { return { detalhe: 'município por município', fonte: fonteP }; }
}

/** «no Brasil», «em São Paulo», «na Bahia», «no Rio de Janeiro» */
export function comPreposicao(abr: string, nome: string): string {
  if (abr === 'br') return 'no Brasil';
  if (abr === 'exterior') return 'no exterior';
  const p: Record<string, string> = { ba: 'na', pb: 'na', gb: 'na', al: 'em', go: 'em', mg: 'em', pe: 'em', ro: 'em', rr: 'em', sc: 'em', sp: 'em', se: 'em' };
  return `${p[abr] ?? 'no'} ${nome}`;
}
