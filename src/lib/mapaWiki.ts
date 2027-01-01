/**
 * Mapa para a Wikipédia (ADR 0106): o estado por município e, ao lado, as maiores cidades com o detalhe mais fino que o
 * site tiver delas — locais de votação (áreas), bairros (áreas), zonas eleitorais —, cada uma num quadro com o nome.
 * Sem áreas finas, a cidade fica inteira, na cor do município. As cores são as do mapa do estado (mesma ordem dos
 * candidatos), calculadas com calcularVisao sobre o arquivo do nível da cidade.
 */
import { buscar, buscarMalhaCidade, urlResultadoNivel, type MalhaCidade, type NivelArquivo } from './dados';
import { agruparLocais, calcularVisao } from './resultados';
import { caixa, caminho, criarProjecao, type Caixa } from './projecao';
import { BORDA_MUNICIPIO, SEM_DADOS } from './cores';
import { temLocais, temZonas } from './anos';
import type { Arquivo, ArquivoResultado, CargoSlug, Turno } from './dominio';

export type NivelWiki = 'locais' | 'bairros' | 'zonas' | 'municipio';
export const NOME_NIVEL: Record<NivelWiki, string> = { locais: 'locais de votação', bairros: 'bairros', zonas: 'zonas eleitorais', municipio: 'município inteiro' };

export interface CidadeWiki { ibge: string; nome: string; nivel: NivelWiki; svg: string; w: number; h: number }

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const ARQ: Record<Exclude<NivelWiki, 'municipio'>, NivelArquivo> = { locais: 'locais', bairros: 'bairros', zonas: 'zonas-cidade' };

/** desenho de um conjunto de feições, com as cores, num quadro próprio (viewBox nas unidades da projeção) */
function desenhar(fundo: GeoJSON.Feature[], areas: GeoJSON.Feature[], cor: (id: string) => string, traco: number) {
  const todas = [...fundo, ...areas];
  const lons: number[] = [], lats: number[] = [];
  const andar = (c: unknown): void => { if (Array.isArray(c) && typeof c[0] === 'number') { lons.push(c[0] as number); lats.push(c[1] as number); } else if (Array.isArray(c)) c.forEach(andar); };
  for (const f of todas) andar((f.geometry as GeoJSON.Polygon).coordinates);
  const p = criarProjecao([Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)]);
  let c: Caixa | undefined;
  for (const f of todas) c = caixa(f.geometry, p, c);
  const [x0, y0, x1, y1] = c!;
  const w = x1 - x0, h = y1 - y0, folga = Math.max(w, h) * 0.02;
  const partes = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${(x0 - folga).toFixed(1)} ${(y0 - folga).toFixed(1)} ${(w + 2 * folga).toFixed(1)} ${(h + 2 * folga).toFixed(1)}">`];
  // a cidade por baixo só com o contorno: o que as áreas não cobrem (lagoas, represas, mar entre ilhas) fica vazio, como
  // no mapa do site, e não cinza (ADR 0114)
  for (const f of fundo) partes.push(`<path d="${caminho(f.geometry, p)}" fill="none" stroke="${BORDA_MUNICIPIO}" stroke-width="${traco}"/>`);
  partes.push(`<g fill-rule="evenodd" stroke="${BORDA_MUNICIPIO}" stroke-width="${traco}" stroke-linejoin="round">`);
  for (const f of areas) partes.push(`<path d="${caminho(f.geometry, p)}" fill="${cor(String(f.id))}"/>`);
  partes.push('</g></svg>');
  return { svg: partes.join(''), w: w + 2 * folga, h: h + 2 * folga };
}

/** escolhe o nível mais fino com áreas desenhadas (pelo menos 3) e pinta a cidade */
export async function montarCidade(o: {
  ano: number; cargo: CargoSlug; turno: Turno; uf: string; ibge: string; nome: string;
  totalCores?: { c: number[]; p: number[]; pintam?: { c: number[]; p: number[] } };
  corMunicipio: string; contornoMunicipio: GeoJSON.Feature | undefined; daltonico: boolean;
}): Promise<CidadeWiki> {
  const niveis: Exclude<NivelWiki, 'municipio'>[] = [];
  if (temLocais(o.ano, o.cargo, o.uf, o.ibge)) niveis.push('locais', 'bairros');
  if (temZonas(o.ano, o.cargo, o.uf)) niveis.push('zonas');
  for (const nivel of niveis) {
    let m: MalhaCidade, arq: Arquivo;
    try {
      [m, arq] = await Promise.all([buscarMalhaCidade(o.ano, o.uf, o.ibge, nivel), buscar<Arquivo>(urlResultadoNivel(o.ano, o.cargo, o.turno, o.uf, ARQ[nivel]))]);
    } catch { continue; }
    if (arq.resumo) continue;
    const areas = m.malha.municipios.features.filter((f) => f.geometry && f.geometry.type !== 'Point');
    if (areas.length < 3) continue;
    // locais juntados numa área do Atlas: o resultado é a soma deles
    const grupos = new Map<string, string[]>();
    for (const f of areas) { const inc = (f.properties as { inclui?: string[] } | null)?.inclui; if (inc?.length) grupos.set(String(f.id), inc); }
    const a = grupos.size ? agruparLocais(arq as ArquivoResultado, grupos) : arq;
    const ids = new Set(areas.map((f) => String(f.id)));
    const v = calcularVisao(a, { abr: o.uf, municipios: ids, ano: o.ano }, { daltonico: o.daltonico, foco: null, totalCores: o.totalCores });
    if (!v.cores.size) continue;
    const d = desenhar(m.fundo.features, areas, (id) => v.cores.get(id) ?? SEM_DADOS, nivel === 'locais' ? 0.15 : 0.4);
    return { ibge: o.ibge, nome: o.nome, nivel, ...d };
  }
  const f = o.contornoMunicipio;
  if (!f) return { ibge: o.ibge, nome: o.nome, nivel: 'municipio', svg: '', w: 1, h: 1 };
  const d = desenhar([], [f], () => o.corMunicipio, 0.6);
  return { ibge: o.ibge, nome: o.nome, nivel: 'municipio', ...d };
}

/** junta o estado e os quadros das cidades: faixa embaixo (estado largo) ou à direita (estado alto) */
/** o quadro «infobox» (ADR 0141; desenho novo no ADR 0145, do modelo do diretor): no canto de cima à esquerda, cada
 * candidato que venceu em algum lugar numa pílula com nome, partido, % no recorte e quantos lugares venceu; em cima da
 * pílula, as cores das faixas que ele pinta; embaixo, a barra da % sobre fundo hachurado */
export interface InfoboxImagem {
  titulo: string;
  blocos: { nome: string; partido: string; total: number; pct: number; cor: string; faixas: { cor: string; k: number; rotulo: string; n: number }[] }[];
  /** «Municípios», «Locais de votação» */
  unidades: string;
  /** «Votos no estado» */
  rotuloVotos: string;
  /** % dos outros candidatos (sem vitória em nenhum lugar) */
  outros?: number;
  /** «Principal: resultado dos 645 municípios», «Destaques: …» */
  rodape: string[];
}
const clarear = (hex: string, t: number) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim()); if (!m) return hex;
  const n = parseInt(m[1], 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((x) => Math.round(x + (255 - x) * t));
  return `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
};
const pctBr = (x: number) => `${(x * 100).toFixed(2).replace('.', ',')}%`;
function quadroInfobox(ib: InfoboxImagem, W: number, fonte: string) {
  const k = W / 1920 * 1.05; // escala do modelo (desenhado num mapa de 6767 px) para a largura da imagem
  const X = 30 * k, larg = 520 * k, barra = 360 * k, col = 49 * k, pilH = 50 * k;
  const chaves = [...new Set(ib.blocos.flatMap((b) => b.faixas.map((f) => f.k)))].sort((a, b) => a - b);
  const xPct = X + larg * 0.62, xN = X + larg * 0.86;
  const t = (x: number, y: number, s: string, px: number, o: { peso?: number; it?: boolean; cor?: string; meio?: boolean } = {}) =>
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="${fonte}" font-size="${(px * k).toFixed(1)}"${o.peso ? ` font-weight="${o.peso}"` : ''}${o.it ? ' font-style="italic"' : ''}${o.meio ? ' text-anchor="middle"' : ''} fill="${o.cor ?? '#000'}">${esc(s)}</text>`;
  const p: string[] = [`<defs><pattern id="ib-hachura" patternUnits="userSpaceOnUse" width="${6 * k}" height="${6 * k}" patternTransform="rotate(-45)"><rect width="${6 * k}" height="${6 * k}" fill="#b4b4b4"/><rect width="${2.4 * k}" height="${6 * k}" fill="#d4d4d4"/></pattern></defs>`];
  let y = 26 * k;
  // cabeçalho: faixas, % no recorte, lugares
  p.push(t(X + (chaves.length * col) / 2, y, 'Votação do vencedor', 15, { peso: 700, it: true, meio: true }));
  p.push(t(xPct, y, ib.rotuloVotos.split(' ')[0], 15, { peso: 700, it: true, meio: true }), t(xPct, y + 17 * k, ib.rotuloVotos.split(' ').slice(1).join(' '), 15, { peso: 700, it: true, meio: true }));
  p.push(t(xN, y, ib.unidades, 15, { peso: 700, it: true, meio: true }));
  y += 24 * k;
  chaves.forEach((c, i) => p.push(t(X + i * col + col / 2, y, c < 0 ? 'só venc.' : c <= 10 ? '<20%' : c >= 100 ? '100%' : `${c}%`, 14, { it: true, meio: true })));
  y += 10 * k;
  for (const b of ib.blocos) {
    // as cores das faixas que ele pinta, na coluna de cada faixa
    for (const f of b.faixas) { const i = chaves.indexOf(f.k); p.push(`<rect x="${(X + i * col).toFixed(1)}" y="${y.toFixed(1)}" width="${(col - 1.5 * k).toFixed(1)}" height="${(12 * k).toFixed(1)}" fill="${f.cor}"/>`); }
    y += 17 * k;
    const x0 = X, r = pilH / 2;
    p.push(`<rect x="${(x0 - 14 * k).toFixed(1)}" y="${y.toFixed(1)}" width="${(6.5 * k).toFixed(1)}" height="${pilH.toFixed(1)}" fill="${b.cor}"/>`);
    p.push(`<path d="M${x0.toFixed(1)} ${y.toFixed(1)}H${(x0 + larg - r).toFixed(1)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${(x0 + larg - r).toFixed(1)} ${(y + pilH).toFixed(1)}H${x0.toFixed(1)}Z" fill="${clarear(b.cor, 0.3)}" stroke="${clarear(b.cor, 0.15)}" stroke-width="${(1 * k).toFixed(1)}"/>`);
    p.push(t(x0 + 6 * k, y + 24 * k, b.nome, 22, { peso: 700, cor: '#fff' }), t(x0 + 6 * k, y + 41 * k, b.partido, 11, { it: true, cor: '#fff' }));
    p.push(t(xPct, y + 32 * k, pctBr(b.pct), 21, { peso: 700, cor: '#fff', meio: true }), t(xN, y + 32 * k, b.total.toLocaleString('pt-BR'), 21, { peso: 700, cor: '#fff', meio: true }));
    y += pilH + 4.5 * k;
    p.push(`<rect x="${x0.toFixed(1)}" y="${y.toFixed(1)}" width="${barra.toFixed(1)}" height="${(9 * k).toFixed(1)}" fill="url(#ib-hachura)"/>`);
    p.push(`<rect x="${x0.toFixed(1)}" y="${y.toFixed(1)}" width="${(barra * Math.min(1, Math.max(0, b.pct))).toFixed(1)}" height="${(9 * k).toFixed(1)}" fill="${b.cor}"/>`);
    y += 18 * k;
  }
  y += 14 * k;
  for (const l of ib.rodape) { p.push(t(X - 14 * k, y, l, 16, { it: true })); y += 21 * k; }
  if (ib.outros && ib.outros > 0.00005) { p.push(t(X - 14 * k, y, `Outros candidatos tiveram ${pctBr(ib.outros)} dos votos`, 16, { it: true })); y += 21 * k; }
  return { svg: p.join(''), w: X + larg + 10 * k, h: y };
}

export function montarMapaWiki(estado: { svg: string; w: number; h: number }, cidades: CidadeWiki[], fonte = 'Montserrat, Arial, sans-serif', infobox?: InfoboxImagem | null) {
  const W = 1920;
  const n = cidades.length;
  const largo = estado.w >= estado.h;
  const gap = 16, rot = 34;
  let partes: string[] = [];
  let total = { w: W, h: 0 };
  // o quadro vai no canto de cima à esquerda e o mapa do estado fica à direita dele (ADR 0145, como no modelo)
  let ibq: { svg: string; w: number; h: number } | null = null;
  if (infobox?.blocos.length) {
    const niveis = [...new Set(cidades.map((c) => c.nivel).filter((v) => v !== 'municipio'))].map((v) => NOME_NIVEL[v]);
    const rodape = niveis.length ? [...infobox.rodape, `Destaques: resultado por ${niveis.join(' e ')}`] : infobox.rodape;
    ibq = quadroInfobox({ ...infobox, rodape }, W, fonte);
  }
  const R = ibq ? Math.round(ibq.w + 20) : 0, MW = W - R;
  const quadro = (c: CidadeWiki, x: number, y: number, bw: number, bh: number) => {
    const ih = bh - rot - 10, iw = bw - 20;
    const k = Math.min(iw / c.w, ih / c.h);
    const dw = c.w * k, dh = c.h * k;
    const interno = c.svg.replace('<svg ', `<svg x="${(x + 10 + (iw - dw) / 2).toFixed(1)}" y="${(y + rot + (ih - dh) / 2).toFixed(1)}" width="${dw.toFixed(1)}" height="${dh.toFixed(1)}" `);
    return `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" fill="none" stroke="#C8CDD3" stroke-width="2"/>`
      + `<text x="${x + 10}" y="${y + 25}" font-family="${fonte}" font-size="20" font-weight="300" letter-spacing="0.5" fill="#B8BEC6">${esc(c.nome.toUpperCase())}</text>${interno}`;
  };
  // mapa do estado como imagem vetorial aninhada
  const aninhar = (s: string, x: number, y: number, w: number, h: number) => s.replace(/<svg ([^>]*?)width="[^"]*" height="[^"]*"/, `<svg $1x="${x}" y="${y}" width="${w}" height="${h}"`).replace(/<title>[^<]*<\/title>/, '');
  if (!n) {
    const h = MW * estado.h / estado.w;
    total = { w: W, h: Math.round(h) };
    partes = [aninhar(estado.svg, R, 0, MW, h)];
  } else if (largo) {
    const mh = MW * estado.h / estado.w, topo = Math.max(mh, ibq ? ibq.h : 0);
    const bw = (W - gap * (n - 1)) / n, bh = Math.min(420, Math.max(300, bw * 1.15));
    partes.push(aninhar(estado.svg, R, 0, MW, mh));
    cidades.forEach((c, i) => partes.push(quadro(c, i * (bw + gap), topo + gap, bw, bh)));
    total = { w: W, h: Math.round(topo + gap + bh) };
  } else {
    const cols = n > 3 ? 2 : 1, linhas = Math.ceil(n / cols);
    const H = 1080, bh = (H - gap * (linhas - 1)) / linhas, bw = Math.min(420, bh * 1.1);
    const mw = Math.min(W - R - cols * (bw + gap), H * estado.w / estado.h), mh = mw * estado.h / estado.w;
    partes.push(aninhar(estado.svg, R, (H - mh) / 2, mw, mh));
    cidades.forEach((c, i) => partes.push(quadro(c, R + mw + gap + (i % cols) * (bw + gap), Math.floor(i / cols) * (bh + gap), bw, bh)));
    total = { w: Math.round(R + mw + cols * (bw + gap)), h: H };
  }
  // o quadro vai no canto de cima à esquerda, por cima do mapa (ADR 0145)
  if (ibq) { partes.push(ibq.svg); total = { w: total.w, h: Math.max(total.h, Math.round(ibq.h)) }; }
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total.w} ${total.h}" width="${total.w}" height="${total.h}">${partes.join('')}</svg>`, ...total };
}
