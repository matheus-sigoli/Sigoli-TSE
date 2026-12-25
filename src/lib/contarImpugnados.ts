/** Candidatos impugnados (ADR 0088): com «contar os impugnados» os votos anulados deles entram nos válidos, ganham
 * percentual e podem vencer no mapa. Só eleição majoritária; o candidato fica marcado como `impugnado`. */
import type { Arquivo, ArquivoResultado, Totais } from './dominio';

export const temImpugnados = (a: Arquivo | null | undefined) =>
  !!a && !a.resumo && a.tipo === 'maj' && (a as ArquivoResultado).cands.some((c, i) => c.anulado && ((a as ArquivoResultado).total.c[i] ?? 0) > 0);

export function contarImpugnados<A extends Arquivo | null | undefined>(arq: A): A {
  if (!temImpugnados(arq)) return arq;
  const a = arq as ArquivoResultado;
  const idx = a.cands.map((c, i) => (c.anulado ? i : -1)).filter((i) => i >= 0);
  // os anulados ficam fora de válidos, brancos e nulos (a diferença para o comparecimento); depois da retotalização,
  // quando o candidato sai do arquivo, o TSE os põe nos nulos: aí saem dos nulos
  const votosPorEleitor = a.cargo === 'senador' ? Math.max(1, a.vagas ?? 1) : 1;
  const somar = (t: Totais, c: number[]): Totais => {
    const t2 = [...t] as Totais;
    const v = idx.reduce((s, i) => s + (c[i] ?? 0), 0);
    const fora = Math.max(0, t2[1] * votosPorEleitor - t2[3] - t2[4] - t2[5]);
    t2[3] += v;
    t2[5] = Math.max(0, t2[5] - Math.max(0, v - fora));
    return t2;
  };
  const mun: ArquivoResultado['mun'] = {};
  for (const k in a.mun) { const r = a.mun[k]; mun[k] = { ...r, t: somar(r.t, r.c) }; }
  return {
    ...a,
    cands: a.cands.map((c) => (c.anulado ? { ...c, anulado: undefined, impugnado: c.anulado } : c)),
    total: { ...a.total, t: somar(a.total.t, a.total.c) },
    mun,
  } as A;
}
