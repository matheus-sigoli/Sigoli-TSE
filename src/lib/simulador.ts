/**
 * Supositório eleitoral (ADR 0044): monta um cenário e "apura" município a município.
 *
 * Dois pontos de partida:
 * - eleição real: os votos de cada candidato a Presidente em cada município (o arquivo nacional do ano);
 * - do zero: candidatos inventados com um % nacional, espalhados pelo eleitorado real de 2022 com uma variação local.
 * Por cima, os mesmos ajustes: pontos percentuais a mais ou a menos para um candidato no país, numa grande região ou num
 * estado; retirar candidatos, passando os votos a outro (coligação) ou repartindo entre os que ficam.
 * Tudo é calculado no navegador; o cenário cabe na URL (#c=...) para ser compartilhado.
 */
import { CODIGO_UF } from './resultados';

export interface CandSim {
  nome: string; partido: string; cor?: string;
  /** eleição real: candidato incluído à mão (político real ou próprio), com o % que recebe no país e, se quiser, por
   *  estado; os votos dele saem dos demais, na proporção que já tinham */
  incluido?: { pct: number; porUf?: Record<string, number> };
}
/** pp = pontos percentuais somados à fatia do candidato onde vale o alvo ('br', grande região 'NE'... ou UF 'sp') */
export interface AjusteSim { cand: number; alvo: string; pp: number }
/** candidato retirado: `para` recebe `pct`% dos votos dele; o resto vai para os demais na proporção que já tinham */
export interface RetiradaSim { cand: number; para: number | null; pct: number }
export interface Cenario {
  modo: 'real' | 'zero';
  /** eleição real: ano e turno do arquivo de Presidente */
  ano: number; turno: 1 | 2;
  cands: CandSim[];
  /** do zero: % nacional de cada candidato (soma livre; é normalizada) */
  base: number[];
  ajustes: AjusteSim[];
  retiradas: RetiradaSim[];
  /** do zero: variação local (0 a 1) e a semente do sorteio */
  ruido: number; semente: number;
  /** comparecimento (do zero) e brancos + nulos, em % */
  comparecimento: number; invalidos: number;
  /** do zero: onde é a eleição — 'br' (o país inteiro, Presidente) ou a sigla de um estado (Governador) */
  ambito?: string;
}

export const GRANDES_REGIOES: Record<string, { nome: string; d: string }> = {
  N: { nome: 'Norte', d: '1' }, NE: { nome: 'Nordeste', d: '2' }, SE: { nome: 'Sudeste', d: '3' }, S: { nome: 'Sul', d: '4' }, CO: { nome: 'Centro-Oeste', d: '5' },
};

/** unidade apurada: município (IBGE) ou o exterior ("zz..."), com o eleitorado e os votos de partida */
export interface UnidadeSim { id: string; uf: string; eleitorado: number; comparecimento: number; validos: number; votos: number[] }

/** gerador pseudoaleatório com semente (mulberry32): o mesmo cenário dá sempre o mesmo mapa e a mesma ordem de apuração */
export function sorteio(semente: number) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const alvoVale = (alvo: string, u: UnidadeSim) =>
  alvo === 'br' || alvo === u.uf || (GRANDES_REGIOES[alvo] && /^\d{7}$/.test(u.id) && u.id[0] === GRANDES_REGIOES[alvo].d);

/** fatias (0..1, soma 1) de cada candidato numa unidade, já com os ajustes e as retiradas */
export function fatias(c: Cenario, u: UnidadeSim, ruidoU: number[] | null): number[] {
  const n = c.cands.length;
  let s: number[];
  if (c.modo === 'real') {
    const tot = u.votos.reduce((x, y) => x + y, 0);
    const reais = c.cands.filter((x) => !x.incluido).length;
    const base = u.votos.slice(0, reais).map((v) => (tot ? v / tot : 0));
    // incluídos à mão: a fatia do estado, se houver, senão a do país (juntos no máximo 95%)
    const inc = c.cands.filter((x) => x.incluido).map((x) => Math.max(0, x.incluido!.porUf?.[u.uf] ?? x.incluido!.pct) / 100);
    const somaInc = inc.reduce((a, b) => a + b, 0);
    const f = somaInc > 0.95 ? 0.95 / somaInc : 1;
    const resto = 1 - somaInc * f;
    s = [...base.map((x) => x * resto), ...inc.map((x) => x * f)];
  } else {
    const soma = c.base.reduce((x, y) => x + Math.max(0, y), 0) || 1;
    s = c.base.map((b, i) => Math.max(0, b) / soma * (ruidoU ? ruidoU[i] : 1));
  }
  for (const a of c.ajustes) if (a.cand < n && alvoVale(a.alvo, u)) s[a.cand] = Math.max(0, s[a.cand] + a.pp / 100);
  let soma = s.reduce((x, y) => x + y, 0) || 1;
  s = s.map((x) => x / soma);
  for (const r of c.retiradas) {
    const v = s[r.cand];
    if (!v) continue;
    s[r.cand] = 0;
    const direto = r.para !== null && r.para !== r.cand ? v * Math.min(100, Math.max(0, r.pct)) / 100 : 0;
    if (direto) s[r.para!] += direto;
    const resto = v - direto;
    const ficam = s.reduce((x, y, i) => x + (c.retiradas.some((q) => q.cand === i) ? 0 : y), 0);
    if (ficam > 0) s = s.map((x, i) => (c.retiradas.some((q) => q.cand === i) ? x : x + resto * x / ficam));
  }
  soma = s.reduce((x, y) => x + y, 0) || 1;
  return s.map((x) => x / soma);
}

export interface Projecao {
  /** votos de cada candidato em cada unidade (mesma ordem de `unidades`) */
  votos: number[][];
  validos: number[]; comparecimento: number[]; eleitorado: number[];
  /** momento (0..1) em que a primeira urna da unidade chega e em que a última chega */
  inicio: number[]; quando: number[];
}

/** parte (0..1) das urnas de uma unidade já apurada no momento t */
export const parteApurada = (p: Projecao, k: number, t: number) =>
  t >= p.quando[k] ? 1 : t <= p.inicio[k] ? 0 : (t - p.inicio[k]) / (p.quando[k] - p.inicio[k]);

export function projetar(c: Cenario, unidades: UnidadeSim[]): Projecao {
  const rnd = sorteio(c.semente || 1);
  const n = c.cands.length;
  const votos: number[][] = [], validos: number[] = [], comparecimento: number[] = [], eleitorado: number[] = [], inicio: number[] = [], quando: number[] = [];
  for (const u of unidades) {
    // variação local do modo do zero: cada candidato ganha um fator entre 1 − r e 1 + r, mais forte nas cidades pequenas
    const peso = Math.min(1, 4000 / Math.max(u.eleitorado, 1)) * 0.5 + 0.5;
    const ruidoU = c.modo === 'zero' ? Array.from({ length: n }, () => Math.max(0.05, 1 + (rnd() * 2 - 1) * c.ruido * 1.6 * peso)) : null;
    const s = fatias(c, u, ruidoU);
    const comp = c.modo === 'real' ? u.comparecimento : Math.round(u.eleitorado * c.comparecimento / 100);
    const val = c.modo === 'real' ? u.validos : Math.round(comp * (1 - c.invalidos / 100));
    comparecimento.push(comp);
    validos.push(val);
    eleitorado.push(u.eleitorado);
    votos.push(s.map((x) => Math.round(x * val)));
    // como numa apuração de verdade: as urnas chegam aos poucos, muitas no começo e cada vez menos no fim; a cidade
    // pequena (poucas urnas) aparece de uma vez num momento sorteado, a grande começa cedo e vai até o fim
    const tam = Math.min(1, Math.log10(Math.max(u.eleitorado, 10)) / 6.5); // 0 (vila) a 1 (São Paulo)
    const ini = Math.pow(rnd(), 1.7) * (0.75 - 0.55 * tam);
    const dur = 0.01 + 0.9 * Math.pow(tam, 3) * (0.6 + 0.4 * rnd());
    inicio.push(ini);
    quando.push(Math.min(1, ini + dur));
  }
  return { votos, validos, comparecimento, eleitorado, inicio, quando };
}

/** totais apurados até o momento t (0..1): parte das urnas de cada cidade, proporcional ao tempo dela */
export function apuradoAte(p: Projecao, t: number, n: number) {
  const votos = new Array<number>(n).fill(0);
  let validos = 0, comp = 0, feitas = 0, eleit = 0, eleitApurado = 0;
  for (let k = 0; k < p.votos.length; k++) {
    eleit += p.eleitorado[k];
    const f = parteApurada(p, k, t);
    if (f <= 0) continue;
    for (let i = 0; i < n; i++) votos[i] += p.votos[k][i] * f;
    validos += p.validos[k] * f;
    comp += p.comparecimento[k] * f;
    eleitApurado += p.eleitorado[k] * f;
    feitas += f >= 1 ? 1 : 0;
  }
  // "seções apuradas": parte do eleitorado cujas urnas já chegaram
  return { votos, validos, comparecimento: comp, cidadesFechadas: feitas, urnas: eleit ? eleitApurado / eleit : 0 };
}

/** cenário ↔ texto da URL (#c=...) */
export const cenarioParaTexto = (c: Cenario) => btoa(unescape(encodeURIComponent(JSON.stringify(c))));
export function textoParaCenario(s: string): Cenario | null {
  try {
    const c = JSON.parse(decodeURIComponent(escape(atob(s)))) as Cenario;
    return c && (c.modo === 'real' || c.modo === 'zero') && Array.isArray(c.cands) ? c : null;
  } catch { return null; }
}

export const UFS_SIGLA = Object.values(CODIGO_UF).sort();
