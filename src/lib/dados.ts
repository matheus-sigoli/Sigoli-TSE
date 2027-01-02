'use client';
/**
 * Carregamento dos arquivos estáticos (/data, /geo) com cache em memória e
 * deduplicação de requisições em andamento.
 */
import { useEffect, useState } from 'react';
import { UFS_EXTINTAS, cargoPorSlug, type Arquivo, type ArquivoResultado, type CargoSlug, type Municipio, type Partido, type Turno } from './dominio';
import { cidadeHistorica, cidadesHistoricas } from './anos';
import { ufDoIbge } from './resultados';
import { caixaGeo } from './projecao';
import polygonClipping from 'polygon-clipping';
import { toGeoJSON, type Topology } from './topojson';

const cache = new Map<string, Promise<unknown>>();

export class ArquivoAusente extends Error {
  constructor(public url: string) {
    super(`Arquivo não encontrado: ${url}`);
  }
}

/** Na Cloudflare os resultados e as malhas (/data/..., /geo/...) ficam noutro Worker (limite de 20 mil arquivos por
 * Worker); na Vercel, no mesmo site */
const BASE_DADOS = process.env.NEXT_PUBLIC_DADOS_URL ?? '';
/** eleições municipais (um arquivo por cidade): Worker próprio, para não passar do limite de arquivos do outro */
const BASE_MUNICIPAL = process.env.NEXT_PUBLIC_DADOS_MUNICIPAL_URL ?? BASE_DADOS;
const MUNICIPAL = /^\/(data|geo)\/(2000|2004|2008|2012|2016|2020|2024)\//;
/** cada ano municipal tem o seu Worker (≈11 mil arquivos por ano): sigoli-tse-municipal (2024) e sigoli-tse-municipal-{ano} */
const baseMunicipal = (url: string) => {
  const ano = MUNICIPAL.exec(url)?.[2];
  return ano === '2024' || !BASE_MUNICIPAL.includes('sigoli-tse-municipal') ? BASE_MUNICIPAL : BASE_MUNICIPAL.replace('sigoli-tse-municipal', `sigoli-tse-municipal-${ano}`);
};
/** França (ADR 0054): uns 4 mil arquivos, no Worker de 2000 (o de dados já beira o limite de 20 mil) */
const FRANCA = /^\/(data|geo)\/fr\//;
/** Rússia (ADR 0083): uns 600 arquivos, no Worker de 2004 */
const RUSSIA = /^\/(data|geo)\/ru\//;
/** 1998 (ADR 0094): com os locais de votação, uns 850 arquivos, no Worker de 2008 */
const ANO1998 = /^\/(data|geo)\/1998\//;
/** República Velha, 1889–1930 (ADR 0098): uns mil arquivos, no Worker de 2012 */
const REPUBLICA_VELHA = /^\/(data|geo)\/(18(89|9\d)|19([0-2]\d|30))\//;
/** menos arquivos no Worker de dados (ADR 0103): áreas dos locais de votação (≈5,6 mil arquivos) no Worker de 2000,
 * bairros do IBGE (≈2,6 mil) no de 2004 e as eleições dos outros países (≈2,3 mil) no de 2008 */
const LOCAIS_AREAS = /^\/geo\/locais-areas\//;
const BAIRROS_IBGE = /^\/geo\/bairros\//;
const OUTROS_PAISES = /^\/(data|geo)\/(es|ar|us|co|cl|pe|mx|pt|jp|bo|de|uy|uk|cr|py)\//;
const urlDe = (url: string) => (FRANCA.test(url) || LOCAIS_AREAS.test(url) ? baseMunicipal('/data/2000/') + url : RUSSIA.test(url) || BAIRROS_IBGE.test(url) ? baseMunicipal('/data/2004/') + url : ANO1998.test(url) || OUTROS_PAISES.test(url) ? baseMunicipal('/data/2008/') + url : REPUBLICA_VELHA.test(url) ? baseMunicipal('/data/2012/') + url : MUNICIPAL.test(url) ? baseMunicipal(url) + url : url.startsWith('/data/') || url.startsWith('/geo/') ? BASE_DADOS + url : url);

import { padronizarSiglas } from './siglas';
export function buscar<T>(url: string): Promise<T> {
  let p = cache.get(url) as Promise<T> | undefined;
  if (!p) {
    p = fetch(urlDe(url)).then(async (r) => {
      if (r.status === 404) throw new ArquivoAusente(url);
      if (!r.ok) throw new Error(`Falha ao carregar ${url} (HTTP ${r.status})`);
      const j = await r.json();
      return (url.startsWith('/data/') ? padronizarSiglas(j) : j) as T;
    });
    p.catch(() => cache.delete(url)); // permite tentar de novo
    cache.set(url, p);
  }
  return p;
}

/** Pré-carrega em segundo plano (ex.: ao passar o mouse numa aba). */
export const preCarregar = (url: string) => void buscar(url).catch(() => {});

/**
 * Arquivos por ano (ADR 0015). Resultados: /data/{ano}/... Malhas que dependem do cadastro de locais do ano
 * (zonas, zonas-cidade, locais, locais-areas): /geo/{nome} em 2026 e /geo/{ano}/{nome} nos outros anos.
 * Municípios, UFs, bairros do IBGE e regiões são os mesmos em todos os anos.
 */
export const geoDoAno = (ano: number, nome: string) => (ano === 2026 ? `/geo/${nome}` : `/geo/${ano}/${nome}`);

/**
 * Vários estados juntos (no Brasil, ?ufs=sp,rj): a "UF" composta "sp+rj". Cada busca por UF junta os arquivos de cada
 * estado (malhas, locais, bairros, resultados); o resto do explorador trata a composta como um estado só.
 */
export const ufsDe = (abr: string) => abr.split('+');
export const ehComposta = (abr: string | null | undefined) => !!abr && abr.includes('+');
const juntarFC = (fcs: GeoJSON.FeatureCollection[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features: fcs.flatMap((f) => f.features) });
const juntarCaixas = (bs: [number, number, number, number][]): [number, number, number, number] =>
  [Math.min(...bs.map((b) => b[0])), Math.min(...bs.map((b) => b[1])), Math.max(...bs.map((b) => b[2])), Math.max(...bs.map((b) => b[3]))];

/** junta arquivos de resultado de estados diferentes: candidatos e partidos pela identidade, votos reindexados */
export function juntarArquivos(arqs: ArquivoResultado[]): ArquivoResultado {
  if (arqs.length === 1) return arqs[0];
  const cands: ArquivoResultado['cands'] = [], idxC = new Map<string, number>();
  const partidos: Partido[] = [], idxP = new Map<string, number>();
  const mapas = arqs.map((a) => ({
    c: a.cands.map((c) => { if (!idxC.has(c.id)) { idxC.set(c.id, cands.length); cands.push(c); } return idxC.get(c.id)!; }),
    p: a.partidos.map((x) => { if (!idxP.has(x.sg)) { idxP.set(x.sg, partidos.length); partidos.push(x); } return idxP.get(x.sg)!; }),
  }));
  const nc = cands.length, np = partidos.length;
  const maj = arqs[0].tipo === 'maj';
  const densa = (v: number[], m: number[], n: number) => { const r = new Array<number>(n).fill(0); v.forEach((x, i) => { if (m[i] !== undefined) r[m[i]] += x; }); return r; };
  const pares = (v: number[], m: number[]) => { const r: number[] = []; for (let i = 0; i < v.length; i += 2) r.push(m[v[i]], v[i + 1]); return r; };
  const mun: ArquivoResultado['mun'] = {};
  const t = [0, 0, 0, 0, 0, 0] as ArquivoResultado['total']['t'];
  const tc = new Array<number>(nc).fill(0), tp = new Array<number>(np).fill(0);
  arqs.forEach((a, k) => {
    const m = mapas[k];
    for (const [id, r] of Object.entries(a.mun)) {
      mun[id] = { t: r.t, c: maj ? densa(r.c, m.c, nc) : pares(r.c, m.c), ...(r.p ? { p: densa(r.p, m.p, np) } : {}) };
    }
    a.total.t.forEach((x, i) => { t[i] += x; });
    densa(a.total.c, m.c, nc).forEach((x, i) => { tc[i] += x; });
    densa(a.total.p ?? [], m.p, np).forEach((x, i) => { tp[i] += x; });
  });
  return { ...arqs[0], abr: arqs.map((a) => a.abr).join('+'), cands, partidos, mun, total: { t, c: tc, p: tp }, pintam: undefined, oficial: undefined };
}

export const urlResultado = (ano: number, cargo: CargoSlug, turno: Turno, abr: string) =>
  `/data/${ano}/${cargo}/${turno}/${abr === 'exterior' ? 'zz' : abr}.json`;

/** Presidente (e o Vice-Presidente eleito à parte, até 1960) usa um arquivo nacional único também na visão por UF. */
/** anos em que o br.json do Presidente é só o resumo (vencedor por município): no estado, o arquivo do estado (ADR 0119) */
const PRESIDENTE_RESUMO = new Set([1950, 1955, 1960]);
export const urlResultadoParaTela = (ano: number, cargo: CargoSlug, turno: Turno, abr: string) =>
  (cargo === 'presidente' || cargo === 'vice-presidente' || cargo === 'regente') && abr !== 'exterior' && !(abr !== 'br' && PRESIDENTE_RESUMO.has(ano))
    ? urlResultado(ano, cargo, turno, 'br') : urlResultado(ano, cargo, turno, abr);

const arquivoMalha = (abr: string) => (abr === 'br' ? 'br.json' : abr === 'exterior' ? 'mundo.json' : `uf/${abr}.json`);
/**
 * Malha municipal do ano: a do IBGE 2025, salvo onde um município novo ainda não existia (ex.: Boa Esperança do Norte
 * junto de Nova Ubiratã até 2022). scripts/malha-ano.mjs grava as trocadas em /geo/{ano}/ e lista em malhas.json.
 */
async function urlMalha(abr: string, ano: number) {
  const arq = arquivoMalha(abr);
  if (ano === 2026) return `/geo/${arq}`;
  const trocadas = await buscar<string[]>(`/geo/${ano}/malhas.json`).catch((): string[] => []);
  return trocadas.includes(arq) ? `/geo/${ano}/${arq}` : `/geo/${arq}`;
}

export type Malha = { municipios: GeoJSON.FeatureCollection; linhas: GeoJSON.FeatureCollection; bbox: [number, number, number, number] };

const malhas = new Map<string, Promise<Malha>>();
/** não são municípios: as lagoas Mirim e dos Patos (RS), que o IBGE desenha como «área operacional»; saem do mapa (ADR 0114) */
export const LAGOAS = new Set(['4300001', '4300002']);
const semLagoas = (fc: GeoJSON.FeatureCollection): GeoJSON.FeatureCollection =>
  ({ ...fc, features: fc.features.filter((f) => !LAGOAS.has(String(f.id ?? (f.properties as { id?: string } | null)?.id))) });
const RIO = '3304557';
const caixaFC = (fc: GeoJSON.FeatureCollection): [number, number, number, number] => {
  const c: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  const ver = (x: unknown): void => {
    if (Array.isArray(x) && typeof x[0] === 'number') { const [lo, la] = x as number[]; c[0] = Math.min(c[0], lo); c[1] = Math.min(c[1], la); c[2] = Math.max(c[2], lo); c[3] = Math.max(c[3], la); }
    else if (Array.isArray(x)) x.forEach(ver);
  };
  for (const f of fc.features) ver((f.geometry as GeoJSON.Polygon | null)?.coordinates);
  return c;
};
/** a cidade do Rio antes da fusão (1975): até 1959 era o Distrito Federal; de 1960 a 1974, a Guanabara (ADR 0119) */
export const rioSeparado = (abr: string, ano: number) => ano < 1975 && (abr === 'gb' || (abr === 'df' && ano < 1960));
export function buscarMalha(abr: string, ano = 2026): Promise<Malha> {
  // a Guanabara (1960–1974) e o Distrito Federal até 1959: só a cidade do Rio, tirada da malha do estado do Rio (ADR 0119)
  if (rioSeparado(abr, ano) || abr in UFS_EXTINTAS) {
    const k = `${ano}:${abr}:rio`;
    let p = malhas.get(k);
    if (!p) {
      p = buscarMalha('rj', 2026).then((m) => {
        const municipios = { ...m.municipios, features: m.municipios.features.filter((f) => String(f.id) === RIO) };
        return { municipios, linhas: { type: 'FeatureCollection' as const, features: [] }, bbox: caixaFC(municipios) };
      });
      malhas.set(k, p);
    }
    return p;
  }
  // o estado do Rio antes da fusão: sem a cidade do Rio, que era outra UF
  if (abr === 'rj' && ano < 1975) {
    const k = `${ano}:rj:sem-rio`;
    let p = malhas.get(k);
    if (!p) {
      p = buscarMalhaCrua('rj', ano).then((m) => {
        const municipios = { ...m.municipios, features: m.municipios.features.filter((f) => String(f.id) !== RIO) };
        return { ...m, municipios, bbox: caixaFC(municipios) };
      });
      malhas.set(k, p);
    }
    return p;
  }
  return buscarMalhaCrua(abr, ano);
}
function buscarMalhaCrua(abr: string, ano: number): Promise<Malha> {
  const k = `${ano}:${abr}`;
  let p = malhas.get(k);
  if (!p && ehComposta(abr)) {
    p = Promise.all(ufsDe(abr).map((u) => buscarMalha(u, ano))).then((ms) => ({
      municipios: juntarFC(ms.map((m) => m.municipios)), linhas: juntarFC(ms.map((m) => m.linhas)), bbox: juntarCaixas(ms.map((m) => m.bbox)),
    }));
    malhas.set(k, p);
  }
  if (!p) {
    p = urlMalha(abr, ano).then((url) => buscar<Topology>(url)).then((topo) => {
      const nomes = Object.keys(topo.objects);
      const area = nomes.includes('municipios') ? 'municipios' : nomes[0];
      const linha = nomes.find((n) => n !== area);
      const municipios = abr === 'rs' || abr === 'br' ? semLagoas(toGeoJSON(topo, area)) : toGeoJSON(topo, area);
      if (abr === 'exterior') desembrulharAntimeridiano(municipios);
      return {
        municipios,
        linhas: linha ? toGeoJSON(topo, linha) : { type: 'FeatureCollection', features: [] },
        bbox: topo.bbox,
      };
    });
    p.catch(() => malhas.delete(k));
    malhas.set(k, p);
  }
  return p;
}

export interface Estado<T> {
  dados: T | null;
  erro: Error | null;
  carregando: boolean;
}

/** Hook mínimo de dados: mantém o último valor enquanto o próximo carrega. */
export function useArquivo<T>(carregar: (() => Promise<T>) | null, chave: string): Estado<T> {
  const [estado, setEstado] = useState<Estado<T>>({ dados: null, erro: null, carregando: !!carregar });
  useEffect(() => {
    if (!carregar) { setEstado({ dados: null, erro: null, carregando: false }); return; }
    let vivo = true;
    setEstado((e) => ({ ...e, carregando: true, erro: null }));
    carregar().then(
      (dados) => vivo && setEstado({ dados, erro: null, carregando: false }),
      (erro: Error) => vivo && setEstado({ dados: null, erro, carregando: false }),
    );
    return () => { vivo = false; };
    // a chave identifica a requisição; `carregar` muda a cada render. Passar de null (nível desligado) para um
    // carregador com a mesma chave também precisa buscar (ex.: distritos de votação dos EUA na mesma UF)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, !!carregar]);
  return estado;
}

/**
 * Nível do mapa. No estado: municipios | zonas. Na visão da cidade (?cid=): zonas | bairros | locais (ADR 0011).
 */
export type Nivel = 'municipios' | 'zonas' | 'bairros' | 'locais';
/** Arquivo de resultado por UF de cada nível. */
/** 'estados': Brasil por estado (um resultado por UF, scripts/estados.py) */
export type NivelArquivo = 'municipios' | 'zonas' | 'zonas-cidade' | 'bairros' | 'locais' | 'estados';

/** `regiao`: o estado pode ser visto por locais de votação (inteiro ou a região escolhida);
 *  `bairrosRegiao`: há região ou cidades escolhidas, que também podem ser vistas por bairros */
export const lerNivel = (s: string | null, abr: string, cidade: boolean, regiao = false, bairrosRegiao = false): Nivel => {
  if (abr === 'br' || abr === 'exterior') return 'municipios';
  if (cidade) return s === 'bairros' || s === 'locais' ? s : 'zonas';
  if (regiao && s === 'locais') return 'locais';
  if (bairrosRegiao && s === 'bairros') return 'bairros';
  return s === 'zonas' ? 'zonas' : 'municipios';
};

/** Eleição municipal: zonas, bairros e locais de uma cidade vêm num arquivo só da cidade (com os candidatos dela). */
export const urlResultadoNivel = (ano: number, cargo: CargoSlug, turno: Turno, abr: string, nivel: NivelArquivo, cid?: string | null) =>
  nivel === 'estados' ? `/data/${ano}/${cargo}/${turno}/estados.json`
    : nivel === 'municipios' ? urlResultadoParaTela(ano, cargo, turno, abr)
    // eleição antiga de uma cidade só (ADR 0099, 0100: também o Governador da Guanabara): o arquivo da cidade
    : (cargoPorSlug(cargo)?.municipal || cidadeHistorica(ano, cargo, abr)) && cid ? `/data/${ano}/${cargo}/${turno}/cidade/${cid}.json`
      : `/data/${ano}/${cargo}/${turno}/${nivel}/${abr}.json`;

export const useResultado = (ano: number, cargo: CargoSlug, turno: Turno, abr: string, nivel: NivelArquivo = 'municipios', cid?: string | null) => {
  const url = urlResultadoNivel(ano, cargo, turno, abr, nivel, cid);
  if (ehComposta(abr) && !cid) {
    // vários estados: um arquivo por estado (o Presidente por município já é o nacional, um só)
    const urls = [...new Set(ufsDe(abr).map((u) => urlResultadoNivel(ano, cargo, turno, u, nivel)))];
    return useArquivo<Arquivo>(() => (urls.length === 1 ? buscar<Arquivo>(urls[0])
      : Promise.all(urls.map((u) => buscar<ArquivoResultado>(u))).then(juntarArquivos)), urls.join('|')); // eslint-disable-line react-hooks/rules-of-hooks
  }
  // Presidente nos anos de resumo: sem o arquivo do estado, o nacional (ADR 0119)
  const reserva = nivel === 'municipios' && url !== urlResultado(ano, cargo, turno, 'br') && (cargo === 'presidente' || cargo === 'vice-presidente') && PRESIDENTE_RESUMO.has(ano)
    ? urlResultado(ano, cargo, turno, 'br') : null;
  return useArquivo<Arquivo>(() => (reserva ? buscar<Arquivo>(url).catch(() => buscar<Arquivo>(reserva)) : buscar<Arquivo>(url)), url); // eslint-disable-line react-hooks/rules-of-hooks
};

/** Áreas das zonas eleitorais da UF, com as divisas dos municípios por cima. */
export function buscarMalhaZonas(ano: number, uf: string): Promise<Malha> {
  const k = `zonas:${ano}:${uf}`;
  let p = malhas.get(k);
  if (!p && ehComposta(uf)) {
    p = Promise.all(ufsDe(uf).map((u) => buscarMalhaZonas(ano, u))).then((ms) => ({
      municipios: juntarFC(ms.map((m) => m.municipios)), linhas: juntarFC(ms.map((m) => m.linhas)), bbox: juntarCaixas(ms.map((m) => m.bbox)),
    }));
    malhas.set(k, p);
  }
  if (!p) {
    // zonas do estado presas a uma cidade (ADR 0025): as áreas de zonas-cidade ("{ibge}-{zona}"); a cidade com uma zona só
    // é o município inteiro, a com várias, dividida
    p = Promise.all([buscar<Topology>(`${geoDoAno(ano, 'zonas-cidade')}/${uf}.json`), buscarMalha(uf, ano)]).then(([topo, base]) => ({
      municipios: toGeoJSON(topo, 'zonas'),
      linhas: base.municipios, // contorno dos municípios
      bbox: base.bbox,
    }));
    p.catch(() => malhas.delete(k));
    malhas.set(k, p);
  }
  return p;
}

/**
 * Malha dos estados do ano (Brasil "por estado"): o contorno de cada UF tirado da malha municipal do ano
 * (scripts/estados-malha.py), na mesma pasta do br.json que o ano usa.
 */
export function buscarMalhaEstados(ano: number): Promise<Malha> {
  const k = `estados:${ano}`;
  let p = malhas.get(k);
  if (!p) {
    const url = ano === 2026 ? Promise.resolve('/geo/estados.json')
      : buscar<string[]>(`/geo/${ano}/malhas.json`).catch((): string[] => []).then((l) => (l.includes('estados.json') ? `/geo/${ano}/estados.json` : '/geo/estados.json'));
    p = url.then((u) => buscar<GeoJSON.FeatureCollection>(u))
      .then((fc) => ({ municipios: fc, linhas: { type: 'FeatureCollection' as const, features: [] }, bbox: fc.bbox?.length === 4 ? (fc.bbox as [number, number, number, number]) : caixaGeo(fc) }));
    p.catch(() => malhas.delete(k));
    malhas.set(k, p);
  }
  return p;
}
export const useMalhaEstados = (ano: number, ativo: boolean) =>
  useArquivo<Malha>(ativo ? () => buscarMalhaEstados(ano) : null, `malha-estados:${ano}:${ativo ? 1 : 0}`);

export const useMalha = (ano: number, abr: string, nivel: 'municipios' | 'zonas' = 'municipios') =>
  useArquivo<Malha>(abr ? () => (nivel === 'zonas' ? buscarMalhaZonas(ano, abr) : buscarMalha(abr, ano)) : null, `malha:${ano}:${abr}:${nivel === 'zonas' ? 'z' : 'm'}`);

// ------------------------------------------------------------------ bairros (ADR 0009)
/** Bairro: área do IBGE (origem 'i') ou nome do cadastro do TSE, sem área (origem 't'). */
export interface Bairro { id: string; ibge: string; nome: string; origem: 'i' | 't'; lon: number | null; lat: number | null; eleitorado: number; locais: number }
export interface Bairros { lista: Bairro[]; porId: Map<string, Bairro>; porCidade: Map<string, Bairro[]> }

const bairrosCache = new Map<string, Promise<Bairros>>();
function buscarBairros(ano: number, uf: string): Promise<Bairros> {
  const k = `${ano}:${uf}`;
  let p = bairrosCache.get(k);
  if (!p && ehComposta(uf)) {
    p = Promise.all(ufsDe(uf).map((u) => buscarBairros(ano, u).catch((): Bairros => ({ lista: [], porId: new Map(), porCidade: new Map() })))).then((bs) => ({
      lista: bs.flatMap((b) => b.lista), porId: new Map(bs.flatMap((b) => [...b.porId])), porCidade: new Map(bs.flatMap((b) => [...b.porCidade])),
    }));
    bairrosCache.set(k, p);
  }
  if (!p) {
    p = buscar<{ b: (string | number | null)[][] }>(`/data/${ano}/bairros/${uf}.json`).then(({ b }) => {
      const lista: Bairro[] = b.map(([id, ibge, nome, origem, lon, lat, eleitorado, locais]) => ({
        id: String(id), ibge: String(ibge), nome: String(nome), origem: origem === 'i' ? 'i' : 't',
        lon: lon as number | null, lat: lat as number | null, eleitorado: Number(eleitorado) || 0, locais: Number(locais) || 0,
      }));
      const porCidade = new Map<string, Bairro[]>();
      for (const x of lista) {
        if (!porCidade.has(x.ibge)) porCidade.set(x.ibge, []);
        porCidade.get(x.ibge)!.push(x);
      }
      return { lista, porId: new Map(lista.map((x) => [x.id, x])), porCidade };
    });
    p.catch(() => bairrosCache.delete(k));
    bairrosCache.set(k, p);
  }
  return p;
}
/** Área urbana de cada município (ADR 0107): setores urbanos do Censo 2022 juntados por município, do DataCross */
export const useUrbano = (uf: string | null) =>
  useArquivo<GeoJSON.FeatureCollection>(uf ? () => buscar<Topology>(`/geo/urbano/${uf}.json`).then((t) => toGeoJSON(t, 'urbano')) : null, `urbano:${uf}`);

export const useBairros = (ano: number, uf: string | null) =>
  useArquivo<Bairros>(uf ? () => buscarBairros(ano, uf) : null, `bairros:${ano}:${uf ?? '-'}`);

/** Malha de uma cidade: áreas do nível (zonas recortadas, bairros do IBGE) + a cidade como fundo + círculos (bairros do TSE ou locais). */
export interface MalhaCidade { malha: Malha; fundo: GeoJSON.FeatureCollection; pontos: GeoJSON.FeatureCollection }
const VAZIA: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

/** Áreas de 2026 com os ids do local de outro ano; áreas que foram para o mesmo local viram uma só feição. */
/** a: área de 2026 → local do ano; i: locais incluídos; f: cidades criadas depois cujas áreas entram nesta */
type TrocaAreas = { a: Record<string, string>; i?: Record<string, string[]>; f?: string[]; d?: string[] };
/**
 * Frestas da malha de locais: as áreas da base não encostam com exatidão umas nas outras, então a união de várias
 * (ou o recorte das repartidas) deixa buracos minúsculos que viram pontinhos com contorno no mapa.
 * Um buraco pequeno (< 3 ha) só fica se outras áreas da cidade o preenchem (enclave de verdade); senão é fresta e some.
 * Pedaços soltos com menos de ~500 m² (lascas) também saem, desde que a área tenha outro pedaço.
 */
function tirarFrestas(fc: GeoJSON.FeatureCollection): GeoJSON.FeatureCollection {
  type Anel = GeoJSON.Position[];
  const area = (r: Anel) => {
    let s = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1];
    return Math.abs(s / 2);
  };
  const caixa = (r: Anel) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of r) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    return [x0, y0, x1, y1] as const;
  };
  const polysDe = (g: GeoJSON.Geometry | null): GeoJSON.Position[][][] =>
    !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  // anéis externos de todas as áreas (quem pode preencher um buraco)
  const externos = fc.features.flatMap((f, fi) => polysDe(f.geometry).map((p) => ({ fi, cx: caixa(p[0]), a: area(p[0]) })));
  if (!externos.length) return fc;
  const lat = (externos[0].cx[1] + externos[0].cx[3]) / 2;
  const m2 = 1 / (111320 * 111320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180))); // 1 m² em graus²
  const LASCA = 500 * m2;
  const FRESTA = 30000 * m2; // 3 ha: buraco maior que isso sem área dentro é de verdade (lago, terra sem local)
  const EPS = 1e-4; // ~11 m, a tolerância da simplificação
  let mudou = false;
  const features = fc.features.map((f, fi) => {
    const polys = polysDe(f.geometry);
    if (!polys.length) return f;
    let novos = polys.map((p) => {
      const buracos = p.slice(1).filter((h) => {
        const ah = area(h);
        if (ah >= FRESTA) return true;
        const [x0, y0, x1, y1] = caixa(h);
        let coberto = 0;
        for (const e of externos) {
          if (e.fi === fi && e.a > ah) continue; // o próprio contorno de fora
          if (e.cx[0] >= x0 - EPS && e.cx[1] >= y0 - EPS && e.cx[2] <= x1 + EPS && e.cx[3] <= y1 + EPS) coberto += e.a;
        }
        return ah > 0 && coberto >= ah * 0.5;
      });
      return buracos.length === p.length - 1 ? p : [p[0], ...buracos];
    });
    if (novos.length > 1) {
      const grandes = novos.filter((p) => area(p[0]) >= LASCA);
      if (grandes.length && grandes.length < novos.length) novos = grandes;
    }
    if (novos.length === polys.length && novos.every((p, i) => p === polys[i])) return f;
    mudou = true;
    return { ...f, geometry: { type: 'MultiPolygon', coordinates: novos } as GeoJSON.MultiPolygon };
  });
  return mudou ? { ...fc, features } : fc;
}

function trocarIds(fc: GeoJSON.FeatureCollection, troca: TrocaAreas): GeoJSON.FeatureCollection {
  const porId = new Map<string, GeoJSON.Position[][][][]>(); // local do ano → multipolígonos das áreas de 2026
  for (const f of fc.features) {
    const id = troca.a[String(f.id)];
    if (!id) continue;
    const g = f.geometry;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    porId.set(id, [...(porId.get(id) ?? []), polys]);
  }
  // áreas de 2026 que eram um local só no ano: une num desenho só, sem a linha entre elas
  const unir = (partes: GeoJSON.Position[][][][]): GeoJSON.Position[][][] => {
    if (partes.length === 1) return partes[0];
    try {
      type MP = [number, number][][][];
      const [a, ...resto] = partes as unknown as MP[];
      return polygonClipping.union(a, ...resto) as unknown as GeoJSON.Position[][][];
    } catch {
      return partes.flat();
    }
  };
  return {
    type: 'FeatureCollection',
    features: [...porId].map(([id, partes]) => [id, unir(partes)] as const).map(([id, coordinates]) => ({
      type: 'Feature', id, properties: troca.i?.[id] ? { inclui: troca.i[id] } : {}, geometry: { type: 'MultiPolygon', coordinates },
    })),
  };
}

/** como montar as áreas de uma eleição municipal antiga (scripts/sp-prefeito.py, scripts/rj-guanabara.py): polígono da
 *  base → unidade da época; `propria`: os polígonos vêm no próprio arquivo (`topo`, malha da época do acervo, ADR 0100) */
type DescArea = { base: 'distritos' | 'zonas-1994' | 'propria'; a: Record<string, string>; fora?: Record<string, string>; topo?: Topology };
type DescCidade = { zonas?: DescArea; bairros?: DescArea };

const cidadesCache = new Map<string, Promise<MalhaCidade>>();
export function buscarMalhaCidade(ano: number, ufPedida: string, ibge: string, nivel: 'zonas' | 'bairros' | 'locais'): Promise<MalhaCidade> {
  // vários estados juntos: a cidade é do estado dela; a Guanabara (UF extinta, ADR 0100): a cidade do Rio, na malha do RJ
  const uf = ehComposta(ufPedida) || ufPedida in UFS_EXTINTAS ? ufDoIbge(ibge) : ufPedida;
  const k = `${ano}:${uf}:${ibge}:${nivel}`;
  let p = cidadesCache.get(k);
  if (!p) {
    p = (async () => {
      const base = await buscarMalha(uf, ano);
      const cidade = base.municipios.features.filter((f) => String(f.id) === ibge);
      const fundo: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: cidade };
      const comMalha = await buscar<Record<string, number>>(`/geo/bairros/${uf}/cidades.json`).catch(() => ({} as Record<string, number>));
      const bairrosIbge = async () => (ibge in comMalha ? toGeoJSON(await buscar<Topology>(`/geo/bairros/${uf}/${ibge}.json`), 'bairros') : VAZIA);
      let areas = VAZIA, linhas = VAZIA, pontos = VAZIA;
      // eleição municipal antiga de uma cidade (ADR 0099): zonas e distritos da época montados com as malhas que o site
      // já tem (distritos do IBGE de 2022, zonas de 1994, um município vizinho que era distrito da cidade)
      const hist = cidadesHistoricas(ano).find((h) => h.ibge === ibge);
      if (hist && nivel !== 'locais' && hist.niveis.includes(nivel)) {
        const desc = (await buscar<DescCidade>(`/geo/${ano}/cidade/${ibge}.json`))[nivel];
        if (desc) {
          let base = desc.base === 'propria' ? toGeoJSON(desc.topo!, 'zonas')
            : desc.base === 'distritos' ? await bairrosIbge()
            : { type: 'FeatureCollection' as const, features: toGeoJSON(await buscar<Topology>(`/geo/1994/zonas-cidade/${uf}.json`), 'zonas').features.filter((f) => String(f.properties?.ibge) === ibge) };
          if (desc.fora) {
            const atual = await buscarMalha(uf, 2026);
            base = { type: 'FeatureCollection', features: [...base.features, ...atual.municipios.features.filter((f) => String(f.id) in desc.fora!)] };
          }
          areas = trocarIds(base, { a: { ...desc.a, ...desc.fora } });
          if (nivel === 'bairros') areas.features.forEach((f) => { f.properties = { ...f.properties, t: 'd' }; });
          const bbox = caixaGeo({ type: 'FeatureCollection', features: [...cidade, ...areas.features] });
          return { malha: { municipios: areas, linhas, bbox }, fundo, pontos };
        }
      }
      const ponto = (id: string, lon: number, lat: number, eleitorado: number): GeoJSON.Feature =>
        ({ type: 'Feature', id, properties: { id, eleitorado }, geometry: { type: 'Point', coordinates: [lon, lat] } });

      if (nivel === 'zonas') {
        const topo = await buscar<Topology>(`${geoDoAno(ano, 'zonas-cidade')}/${uf}.json`);
        const todas = toGeoJSON(topo, 'zonas');
        areas = { type: 'FeatureCollection', features: todas.features.filter((f) => String(f.properties?.ibge) === ibge) };
      } else if (nivel === 'bairros') {
        areas = await bairrosIbge();
        // bairros completos (ADR 0153): bairro do TSE que ganhou área na malha deixa de ser círculo
        const comArea = new Set(areas.features.map((f) => String(f.id)));
        const bairros = await buscarBairros(ano, uf).catch((): Bairros => ({ lista: [], porId: new Map(), porCidade: new Map() }));
        pontos = {
          type: 'FeatureCollection',
          features: (bairros.porCidade.get(ibge) ?? [])
            .filter((x) => x.origem === 't' && x.lon !== null && x.lat !== null && !comArea.has(x.id))
            .sort((a, b) => b.eleitorado - a.eleitorado) // maiores embaixo
            .map((x) => ponto(x.id, x.lon!, x.lat!, x.eleitorado)),
        };
      } else {
        // locais de votação: áreas do Atlas Eleitoral 2026 (ADR 0012); sem elas, círculos sobre os bairros do IBGE
        // outros anos: as mesmas áreas, com os ids trocados pelos locais do ano (scripts/areas-ano.mjs, ADR 0015)
        const comAreas = await buscar<Record<string, number>>(`/geo/locais-areas/${uf}/cidades.json`).catch(() => ({} as Record<string, number>));
        const troca = ano === 2026 ? null
          : (await buscar<Record<string, TrocaAreas>>(`${geoDoAno(ano, 'locais-areas')}/${uf}.json`).catch(() => ({} as Record<string, TrocaAreas>)))[ibge];
        if (ibge in comAreas && (ano === 2026 || troca)) {
          areas = toGeoJSON(await buscar<Topology>(`/geo/locais-areas/${uf}/${ibge}.json`), 'locais');
          for (const cod of troca?.f ?? []) {
            const anexa = toGeoJSON(await buscar<Topology>(`/geo/locais-areas/${uf}/${cod}.json`), 'locais');
            areas = { type: 'FeatureCollection', features: [...areas.features, ...anexa.features] };
          }
          if (troca) areas = trocarIds(areas, troca);
          if (troca?.d?.length) {
            // área de 2026 com mais de um local do ano: os pedaços repartidos (scripts/areas-ano.mjs)
            const div = toGeoJSON(await buscar<Topology>(`${geoDoAno(ano, 'locais-areas')}/${uf}-div.json`), 'locais');
            const ds = new Set(troca.d);
            const pedacos = div.features.filter((f) => ds.has(String(f.id))).map((f) => ({
              ...f, properties: { ...f.properties, ...(troca.i?.[String(f.id)] ? { inclui: troca.i[String(f.id)] } : {}) },
            }));
            areas = { type: 'FeatureCollection', features: [...areas.features.filter((f) => !ds.has(String(f.id))), ...pedacos] };
          }
          areas = tirarFrestas(areas);
          const bbox = caixaGeo({ type: 'FeatureCollection', features: [...cidade, ...areas.features] });
          return { malha: { municipios: areas, linhas, bbox }, fundo, pontos };
        }
        const ib = await bairrosIbge();
        linhas = ib;
        const locais = await buscarLocais(ano, uf);
        pontos = {
          type: 'FeatureCollection',
          features: (locais.porCidade.get(ibge) ?? [])
            .filter((l) => l.lon !== null && l.lat !== null)
            .sort((a, b) => b.eleitorado - a.eleitorado)
            .map((l) => ponto(l.id, l.lon!, l.lat!, l.eleitorado)),
        };
      }
      const bbox = caixaGeo({ type: 'FeatureCollection', features: [...cidade, ...areas.features, ...pontos.features] });
      return { malha: { municipios: areas, linhas, bbox }, fundo, pontos };
    })();
    p.catch(() => cidadesCache.delete(k));
    cidadesCache.set(k, p);
  }
  return p;
}
export const useMalhaCidade = (ano: number, uf: string | null, ibge: string | null, nivel: 'zonas' | 'bairros' | 'locais') =>
  useArquivo<MalhaCidade>(uf && ibge ? () => buscarMalhaCidade(ano, uf, ibge, nivel) : null, `cidade:${ano}:${uf}:${ibge}:${nivel}`);

/**
 * Região (micro ou mesorregião, ou cidades escolhidas) por locais de votação ou por bairros: junta as malhas de cada
 * cidade dela num mapa só. Locais: cidades com áreas do Atlas entram com as áreas; as demais, com círculos sobre o
 * município (cinza) e os bairros. Bairros: os do IBGE com área e os do TSE em círculos.
 * O contorno dos municípios vai por cima, para a região continuar legível.
 */
async function buscarMalhaRegiao(ano: number, uf: string, ibges: string[], nivel: 'bairros' | 'locais'): Promise<MalhaCidade> {
  const cidades = await Promise.all(ibges.map((i) => buscarMalhaCidade(ano, uf, i, nivel)));
  const juntar = (fcs: GeoJSON.FeatureCollection[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features: fcs.flatMap((f) => f.features) });
  const municipios = juntar(cidades.map((c) => c.malha.municipios));
  const pontos = juntar(cidades.map((c) => c.pontos));
  // todas as cidades: a que não tem local no ano (criada depois) fica no fundo, em cinza com fundoCinza (ADR 0146)
  const fundo = juntar(cidades.map((c) => c.fundo));
  const linhas = juntar([...cidades.map((c) => c.malha.linhas), ...cidades.map((c) => c.fundo)]);
  const bbox = caixaGeo(juntar([...cidades.map((c) => c.fundo), municipios, pontos]));
  return { malha: { municipios, linhas, bbox }, fundo, pontos };
}
export const useMalhaRegiao = (ano: number, uf: string | null, reg: string | null, ibges: string[] | null, nivel: 'bairros' | 'locais' = 'locais') =>
  useArquivo<MalhaCidade>(uf && reg && ibges?.length ? () => buscarMalhaRegiao(ano, uf, ibges, nivel) : null, `regiao:${ano}:${uf}:${reg}:${nivel}:${ibges?.length ?? 0}`);

/** Local de votação (cadastro do TSE). */
export interface Local {
  id: string; ibge: string; zona: string; nome: string; bairro: string;
  lon: number | null; lat: number | null; eleitorado: number; idBairro: string;
}
export interface Locais { lista: Local[]; porId: Map<string, Local>; porCidade: Map<string, Local[]> }
const locaisCache = new Map<string, Promise<Locais>>();
export function buscarLocais(ano: number, uf: string): Promise<Locais> {
  const k = `${ano}:${uf}`;
  let p = locaisCache.get(k);
  if (!p && ehComposta(uf)) {
    p = Promise.all(ufsDe(uf).map((u) => buscarLocais(ano, u))).then((ls) => ({
      lista: ls.flatMap((l) => l.lista), porId: new Map(ls.flatMap((l) => [...l.porId])), porCidade: new Map(ls.flatMap((l) => [...l.porCidade])),
    }));
    locaisCache.set(k, p);
  }
  if (!p) {
    p = buscar<{ l: (string | number | null)[][] }>(`${geoDoAno(ano, 'locais')}/${uf}.json`).then(({ l }) => {
      const lista: Local[] = l.map((r) => ({
        id: String(r[0]), ibge: String(r[1]), zona: String(r[2]), nome: String(r[3]), bairro: String(r[4] ?? ''),
        lon: r[5] as number | null, lat: r[6] as number | null, eleitorado: Number(r[7]) || 0, idBairro: String(r[8] ?? ''),
      }));
      const porCidade = new Map<string, Local[]>();
      for (const x of lista) {
        if (!porCidade.has(x.ibge)) porCidade.set(x.ibge, []);
        porCidade.get(x.ibge)!.push(x);
      }
      return { lista, porId: new Map(lista.map((x) => [x.id, x])), porCidade };
    });
    p.catch(() => locaisCache.delete(k));
    locaisCache.set(k, p);
  }
  return p;
}
export const useLocais = (ano: number, uf: string | null) => useArquivo<Locais>(uf ? () => buscarLocais(ano, uf) : null, `locais:${ano}:${uf ?? '-'}`);

export const useMunicipios = (ano: number) =>
  useArquivo<Municipio[]>(() => buscar<Municipio[]>(`/data/${ano}/municipios.json`), `municipios:${ano}`);

/**
 * Regiões do IBGE dentro do estado (scripts/regioes.mjs): micro e mesorregiões; regiões imediatas e intermediárias
 * (códigos com prefixo im/in) e regiões metropolitanas (prefixo rm). A meso é o `pai` da micro; a intermediária, o da imediata.
 */
export type TipoRegiao = 'micro' | 'meso' | 'imediata' | 'intermediaria' | 'metropolitana';
export interface Regiao { tipo: TipoRegiao; nome: string; uf: string; pai?: string }
export interface Regioes { regioes: Record<string, Regiao>; /** ibge → [microrregião, região imediata, região metropolitana?] */ municipios: Record<string, string[]> }
export const useRegioes = () => useArquivo<Regioes>(() => buscar('/geo/regioes.json'), 'regioes:6');
export const NOME_TIPO_REGIAO: Record<TipoRegiao, string> = {
  micro: 'Microrregião', meso: 'Mesorregião', imediata: 'Região imediata', intermediaria: 'Região intermediária',
  metropolitana: 'Região metropolitana',
};

/** Grandes regiões do país (no Brasil, `reg` = siglas separadas por vírgula, ex.: "S,SE"); o dígito é o 1º do código do IBGE */
export const REGIOES_PAIS: { s: string; nome: string; d: string }[] = [
  { s: 'N', nome: 'Norte', d: '1' }, { s: 'NE', nome: 'Nordeste', d: '2' }, { s: 'CO', nome: 'Centro-Oeste', d: '5' },
  { s: 'SE', nome: 'Sudeste', d: '3' }, { s: 'S', nome: 'Sul', d: '4' },
];
/** `reg` de grandes regiões → as regiões escolhidas (ou null, se não for) */
export const regioesDoPais = (reg: string | null) => {
  if (!reg) return null;
  const l = reg.split(',').map((x) => REGIOES_PAIS.find((r) => r.s === x));
  return l.length && l.every(Boolean) ? (l as typeof REGIOES_PAIS) : null;
};
export const nomeRegioesPais = (l: typeof REGIOES_PAIS) => {
  const n = l.map((r) => r.nome);
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}` : n[0];
};

/**
 * Exterior: continentes e regiões do mundo, pelo código ISO de 3 letras do país (`pais` em municipios.json).
 * O México fica na América do Norte; o Oriente Médio (com a Turquia) separado do resto da Ásia; o Cáucaso na Ásia.
 */
export const CONTINENTES = [
  { s: 'AMS', nome: 'América do Sul', paises: 'ARG BOL CHL COL ECU GUY GUF PRY PER SUR URY VEN' },
  { s: 'AMC', nome: 'América Central e Caribe', paises: 'ATG BHS BRB BLZ CRI CUB DMA DOM SLV GRD GTM HTI HND JAM NIC PAN PRI KNA LCA VCT TTO' },
  { s: 'AMN', nome: 'América do Norte', paises: 'USA CAN MEX' },
  { s: 'EUR', nome: 'Europa', paises: 'ALB DEU AND AUT BEL BLR BIH BGR CYP HRV DNK SVK SVN ESP EST FIN FRA GRC HUN IRL ISL ITA LVA LIE LTU LUX MKD MLT MDA MCO MNE NOR NLD POL PRT GBR CZE ROU RUS SMR SRB SWE CHE UKR VAT XKX' },
  { s: 'AFR', nome: 'África', paises: 'AGO DZA BEN BWA BFA BDI CPV CMR TCD COM COG CIV DJI EGY ERI SWZ ETH GAB GMB GHA GIN GNQ GNB KEN LSO LBR LBY MDG MWI MLI MAR MUS MRT MOZ NAM NER NGA CAF COD RWA STP SEN SLE SYC SOM SDN SSD TZA TGO TUN UGA ZMB ZWE ZAF' },
  { s: 'ORM', nome: 'Oriente Médio', paises: 'SAU BHR QAT ARE YEM IRQ IRN ISR JOR KWT LBN OMN PSE SYR TUR' },
  { s: 'ASI', nome: 'Ásia', paises: 'AFG ARM AZE BGD BTN BRN KHM KAZ CHN HKG MAC PRK KOR PHL GEO IND IDN JPN KGZ LAO MYS MDV MNG MMR NPL PAK SGP LKA TJK THA TWN TLS TKM UZB VNM' },
  { s: 'OCE', nome: 'Oceania', paises: 'AUS NZL FJI PNG WSM TON VUT SLB' },
].map((c) => ({ ...c, paises: new Set(c.paises.split(' ')) }));
/** `reg` de continentes (exterior) → os escolhidos (ou null, se não for) */
export const continentesDe = (reg: string | null) => {
  if (!reg) return null;
  const l = reg.split(',').map((x) => CONTINENTES.find((r) => r.s === x));
  return l.length && l.every(Boolean) ? (l as typeof CONTINENTES) : null;
};
/** continente de uma unidade do exterior (a Guiana Francesa é da França, mas fica na América do Sul) */
const GUIANA_FRANCESA = /CAIENA|LOYAPOCK|OIAPOQUE|GUIANA FRANCESA/;
export const continenteDe = (m: { pais?: string; nome: string }) =>
  GUIANA_FRANCESA.test(m.nome) ? 'AMS' : CONTINENTES.find((c) => c.paises.has(m.pais ?? ''))?.s ?? null;
export const nomeLista = (l: { nome: string }[]) => {
  const n = l.map((r) => r.nome);
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}` : n[0];
};

/** a região `reg` contém o município? (micro/imediata: ela mesma; meso/intermediária: o pai) */
export const naRegiao = (r: Regioes | null, ibge: string, reg: string) => {
  const pais = regioesDoPais(reg);
  if (pais) return pais.some((x) => x.d === ibge[0]);
  return (r?.municipios[ibge] ?? []).some((c) => c === reg || r!.regioes[c]?.pai === reg);
};

/**
 * Países que cruzam a linha de data (Rússia, Fiji) têm anéis que saltam de +180 para -180,
 * o que desenha uma faixa horizontal no mapa. Desloca a parte oeste em +360°.
 */
function desembrulharAntimeridiano(fc: GeoJSON.FeatureCollection) {
  const anel = (r: GeoJSON.Position[]) => {
    const temLeste = r.some(([x]) => x > 150);
    const temOeste = r.some(([x]) => x < -150);
    // cria pontos novos: as posições são compartilhadas entre arcos vizinhos
    if (temLeste && temOeste) for (let i = 0; i < r.length; i++) if (r[i][0] < 0) r[i] = [r[i][0] + 360, r[i][1]];
  };
  for (const f of fc.features) {
    const g = f.geometry;
    if (g.type === 'Polygon') g.coordinates.forEach(anel);
    else if (g.type === 'MultiPolygon') g.coordinates.forEach((p) => p.forEach(anel));
  }
}
