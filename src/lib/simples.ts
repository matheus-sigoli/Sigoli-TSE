/**
 * Países com um só cargo (presidente) e divisão em dois níveis, mais um intermediário opcional (ADR 0036):
 * Chile (regiões → comunas), Peru (departamentos → províncias → distritos), Uruguai (departamentos → séries) e França
 * (departamentos → comunas).
 * Dados em /data/{pais}/presidente/{eleicao}.json; malha em /geo/{pais}/pais.json (o país inteiro) e
 * /geo/{pais}/{n1}.json (uma região ou departamento, com mais detalhe).
 */
import { corAnotada } from './coresAnotadas';
import { atribuirCores, corDaFaixa, NEUTRO, registrarCoresPais, type Faixas } from './cores';
import { buscar } from './dados';
import { toGeoJSON, type Topology } from './topojson';

export interface NivelSimples {
  /** objeto na malha e no arquivo de dados: n1, n2 ou n3; lv = locais de votação (pontos, só dentro de um n1);
   * bai = distritos/bairros somados dos locais (áreas, só dentro de um n1; ADR 0051) */
  obj: 'n1' | 'n2' | 'n3' | 'lv' | 'bai';
  /** na URL (?nivel=) e nos botões */
  id: string;
  rotulo: string;
  un: [string, string];
  /** feminino (para "somadas", "na região") */
  fem?: boolean;
}
export interface EleicaoSimples {
  slug: string; ano: number; data: string; turno: 1 | 2; rotulo: string;
  /** malha própria da eleição: /geo/{pais}/{malha}/pais.json (França: as comunas mudam de um ano para o outro) */
  malha?: string;
  /** há resultado por local de votação: /data/{pais}/locais/{eleicao}/{n1}.json (ADR 0049) */
  locais?: boolean;
  /** tipo de eleição (França, ADR 0054): pasta em /data/{pais}/{cargo}/; sem ele, presidente */
  cargo?: string;
  /** divisão própria da eleição no nível 1 (Chile até 1970: as 25 províncias de 1937–1974), com a malha em `malha` */
  n1?: Record<string, [string, string]>;
  nivelN1?: { rotulo: string; un: [string, string]; fem?: boolean };
}
/** tipos de eleição de um país com mais de um (França): rótulo no seletor e título no painel */
export interface CargoSimples { rotulo: string; titulo: string; marca: string }
export interface PaisSimples {
  id: 'chile' | 'peru' | 'uruguai' | 'franca' | 'colombia' | 'bolivia' | 'paraguai' | 'costarica' | 'alemanha' | 'japao' | 'reinounido' | 'russia' | 'israel';
  /** pasta em /data e /geo */
  pasta: string;
  nome: string;
  bandeira: string;
  eleicoes: EleicaoSimples[];
  /** locais de votação num arquivo só por n1, com todas as eleições (ADR 0086) */
  locaisJuntos?: boolean;
  /** pasta da malha de fato: anos com as mesmas unidades usam um arquivo só (ADR 0086) */
  malhaDe?: (malha: string, onde: string) => string;
  padrao: string;
  niveis: NivelSimples[];
  /** nome do nível 1 no seletor "Onde" e na URL (?onde=slug) */
  n1: Record<string, [string, string]>;
  /** % sobre os votos válidos (Chile e Peru publicam assim) */
  baseTexto: string;
  /** rodapé: texto e links das fontes */
  fonte: string;
  links: [string, string][];
  creditoMapa: string;
  notas?: (e: EleicaoSimples) => string;
  cargos?: Record<string, CargoSimples>;
  /** o voto em branco conta como nulo (Alemanha): o painel mostra só «Nulos» */
  semBrancos?: boolean;
}

export interface CandidatoSimples { k: string; n: string; s: string; cor?: string;
  /** soma de vários («Outros», Colômbia, ADR 0078): aparece no painel, mas nunca conta como vencedor de uma área */
  ag?: 1 }
/** [inscritos (0: sem dado), votos emitidos, brancos, nulos, votos de cada candidato...] */
export type LinhaSimples = number[];
export interface ArquivoSimples {
  eleicao: string;
  data: string;
  cands: CandidatoSimples[];
  nac: LinhaSimples;
  n1: Record<string, LinhaSimples>;
  n2?: Record<string, LinhaSimples>;
  n3: Record<string, LinhaSimples>;
  nomes: Record<string, string>;
  /** unidade do nível 1 que ainda não existia, pintada com a de origem (Peru: Pasco em Junín, Ucayali em Loreto) */
  alias?: Record<string, string>;
  /** votos no exterior (somados ao total do país, sem lugar no mapa) */
  ext?: LinhaSimples;
}

/** resultado por local de votação de um n1: linhas, nomes, comuna (n3) e ponto [lon, lat] de cada local */
export interface ArquivoLocais {
  cands: string[];
  lv: Record<string, LinhaSimples>;
  nomes: Record<string, string>;
  com: Record<string, string>;
  pts: Record<string, [number, number]>;
  /** soma dos locais por distrito censal (bairro) e o nome de cada um */
  bai?: Record<string, LinhaSimples>;
  nomesBai?: Record<string, string>;
}
/** malha dos distritos/bairros de um n1 (objeto n3 da topologia) */
export const buscarDistritosSimples = (p: PaisSimples, n1: string): Promise<GeoJSON.FeatureCollection> =>
  (p.locaisJuntos
    // com os locais juntos, a malha dos distritos vem no mesmo arquivo, em «_malha» (ADR 0086)
    ? buscar<{ _malha?: Topology }>(`/data/${p.pasta}/locais/${n1}.json`).then((m) => m._malha ?? topoDe(`/geo/${p.pasta}/distritos/${n1}.json`))
    : topoDe(`/geo/${p.pasta}/distritos/${n1}.json`)).then((t) => toGeoJSON(t, 'n3'));
/** locais de uma eleição num n1; com `locaisJuntos` (ADR 0086) um arquivo por n1 traz todas as eleições ({slug: locais}) */
export const buscarLocaisSimples = (p: PaisSimples, e: string, n1: string): Promise<ArquivoLocais> =>
  p.locaisJuntos
    ? buscar<Record<string, ArquivoLocais>>(`/data/${p.pasta}/locais/${n1}.json`).then((m) => {
      if (!m[e]) throw new Error(`sem locais de ${e} em ${n1}`);
      return m[e];
    })
    : buscar<ArquivoLocais>(`/data/${p.pasta}/locais/${e}/${n1}.json`);
/** pontos dos locais (GeoJSON), com o eleitorado para o tamanho do círculo */
export const pontosLocais = (l: ArquivoLocais): GeoJSON.FeatureCollection => ({
  type: 'FeatureCollection',
  features: Object.entries(l.pts).map(([id, c]) => ({
    type: 'Feature', id, properties: { eleitorado: l.lv[id]?.[0] ?? 0 }, geometry: { type: 'Point', coordinates: c },
  })),
});

export const buscarArquivoSimples = (p: PaisSimples, e: string) =>
  buscar<ArquivoSimples>(`/data/${p.pasta}/${p.eleicoes.find((x) => x.slug === e)?.cargo ?? 'presidente'}/${e}.json`);
/** cargo da eleição (padrão: presidente) */
export const cargoDe = (p: PaisSimples, e: EleicaoSimples): CargoSimples =>
  p.cargos?.[e.cargo ?? 'presidente'] ?? { rotulo: 'Presidenciais', titulo: 'Presidente', marca: 'Presidente' };

const malhas = new Map<string, Promise<Topology>>();
const topoDe = (arq: string) => {
  let pr = malhas.get(arq);
  if (!pr) {
    pr = buscar<Topology>(arq);
    pr.catch(() => malhas.delete(arq));
    malhas.set(arq, pr);
  }
  return pr;
};
export interface MalhaSimples { n1: GeoJSON.FeatureCollection; n2?: GeoJSON.FeatureCollection; n3: GeoJSON.FeatureCollection; bbox: [number, number, number, number] }
export const buscarMalhaSimples = (p: PaisSimples, onde: string | null, malha?: string): Promise<MalhaSimples> =>
  topoDe(`/geo/${p.pasta}/${malha ? `${p.malhaDe ? p.malhaDe(malha, onde ?? 'pais') : malha}/` : ''}${onde ?? 'pais'}.json`).then((t) => ({
    n1: t.objects.n1 ? toGeoJSON(t, 'n1') : { type: 'FeatureCollection', features: [] },
    n2: t.objects.n2 ? toGeoJSON(t, 'n2') : undefined,
    n3: toGeoJSON(t, 'n3'),
    bbox: t.bbox as [number, number, number, number],
  }));

export const validosDe = (l: LinhaSimples) => { let s = 0; for (let i = 4; i < l.length; i++) s += l[i] || 0; return s; };
export const somarSimples = (ls: LinhaSimples[], n: number): LinhaSimples => {
  const r = new Array<number>(4 + n).fill(0);
  for (const l of ls) l.forEach((x, i) => { r[i] += x || 0; });
  return r;
};
/** candidatos que são soma de vários, no arquivo aberto agora (o explorador marca ao abrir; ADR 0078) */
let agregados = new Set<number>();
export const marcarAgregados = (a: ArquivoSimples | null | undefined) => {
  agregados = new Set((a?.cands ?? []).flatMap((c, i) => (c.ag ? [i] : [])));
};
export const vencedorSimples = (l: LinhaSimples) => {
  let max = 0, iv = -1;
  for (let i = 4; i < l.length; i++) if (l[i] > max && !agregados.has(i - 4)) { max = l[i]; iv = i - 4; }
  return iv;
};

export function coresSimples(p: PaisSimples, a: ArquivoSimples, daltonico: boolean): Faixas[] {
  const bases: Record<string, string> = {};
  const chaves = a.cands.map((c) => {
    const k = `${p.pasta.toUpperCase()}-${c.k}`;
    const anot = corAnotada(p.nome, c.s || c.k, a.eleicao);
    if (anot) bases[k] = anot;
    else if (c.cor) bases[k] = c.cor;
    return k;
  });
  registrarCoresPais('', bases);
  return atribuirCores(chaves, daltonico);
}

/** % sobre os votos válidos */
export function corDaAreaSimples(l: LinhaSimples | null, cores: Faixas[], foco: number | null, soVitorias: boolean): string | null {
  if (!l) return null;
  const t = validosDe(l);
  if (!t) return NEUTRO['10'];
  const iv = vencedorSimples(l);
  const max = iv >= 0 ? l[4 + iv] : 0;
  if (foco !== null) {
    const x = l[4 + foco] ?? 0;
    if (soVitorias && !(x > 0 && x >= max)) return NEUTRO['30'];
    return x > 0 ? corDaFaixa(cores[foco], x / t) : NEUTRO['10'];
  }
  return iv >= 0 ? corDaFaixa(cores[iv], max / t) : NEUTRO['10'];
}
