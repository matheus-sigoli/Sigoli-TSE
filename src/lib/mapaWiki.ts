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
/** o quadro «infobox» (ADR 0141): quem venceu onde, com as cores de cada faixa e quantos lugares em cada uma */
export interface InfoboxImagem { titulo: string; blocos: { nome: string; partido: string; total: number; faixas: { cor: string; rotulo: string; n: number }[] }[] }
function quadroInfobox(ib: InfoboxImagem, W: number, y0: number, fonte: string) {
  const col = Math.min(4, Math.max(1, ib.blocos.length)), cw = W / col, linha = 30;
  const altBloco = (b: InfoboxImagem['blocos'][number]) => 40 + b.faixas.length * linha;
  const linhas: InfoboxImagem['blocos'][] = [];
  for (let i = 0; i < ib.blocos.length; i += col) linhas.push(ib.blocos.slice(i, i + col));
  const partes = [`<text x="${W / 2}" y="${y0 + 34}" text-anchor="middle" font-family="${fonte}" font-size="26" font-weight="700" fill="#5F6670">${esc(ib.titulo)}</text>`];
  let y = y0 + 60;
  for (const lb of linhas) {
    const h = Math.max(...lb.map(altBloco));
    lb.forEach((b, i) => {
      const x = i * cw + 24;
      partes.push(`<text x="${x}" y="${y + 24}" font-family="${fonte}" font-size="22" font-weight="700" fill="#5F6670">${esc(`${b.nome} (${b.partido}) — ${b.total}`)}</text>`);
      b.faixas.forEach((f, k) => {
        const yy = y + 40 + k * linha;
        partes.push(`<rect x="${x}" y="${yy}" width="34" height="22" rx="3" fill="${f.cor}" stroke="#8A9099" stroke-width="1"/>`);
        partes.push(`<text x="${x + 44}" y="${yy + 17}" font-family="${fonte}" font-size="19" fill="#5F6670">${esc(`${f.rotulo} (${f.n})`)}</text>`);
      });
    });
    y += h + 12;
  }
  return { svg: partes.join(''), h: y - y0 + 8 };
}

export function montarMapaWiki(estado: { svg: string; w: number; h: number }, cidades: CidadeWiki[], fonte = 'Montserrat, Arial, sans-serif', infobox?: InfoboxImagem | null) {
  const W = 1920;
  const n = cidades.length;
  const largo = estado.w >= estado.h;
  const gap = 16, rot = 34;
  let partes: string[] = [];
  let total = { w: W, h: 0 };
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
    const h = W * estado.h / estado.w;
    total = { w: W, h: Math.round(h) };
    partes = [aninhar(estado.svg, 0, 0, W, h)];
  } else if (largo) {
    const mh = W * estado.h / estado.w;
    const bw = (W - gap * (n - 1)) / n, bh = Math.min(420, Math.max(300, bw * 1.15));
    partes.push(aninhar(estado.svg, 0, 0, W, mh));
    cidades.forEach((c, i) => partes.push(quadro(c, i * (bw + gap), mh + gap, bw, bh)));
    total = { w: W, h: Math.round(mh + gap + bh) };
  } else {
    const cols = n > 3 ? 2 : 1, linhas = Math.ceil(n / cols);
    const H = 1080, bh = (H - gap * (linhas - 1)) / linhas, bw = Math.min(420, bh * 1.1);
    const mw = Math.min(W - cols * (bw + gap), H * estado.w / estado.h), mh = mw * estado.h / estado.w;
    partes.push(aninhar(estado.svg, 0, (H - mh) / 2, mw, mh));
    cidades.forEach((c, i) => partes.push(quadro(c, mw + gap + (i % cols) * (bw + gap), Math.floor(i / cols) * (bh + gap), bw, bh)));
    total = { w: Math.round(mw + cols * (bw + gap)), h: H };
  }
  if (infobox?.blocos.length) {
    const q = quadroInfobox(infobox, total.w, total.h + 8, fonte);
    partes.push(q.svg);
    total = { w: total.w, h: Math.round(total.h + 8 + q.h) };
  }
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total.w} ${total.h}" width="${total.w}" height="${total.h}">${partes.join('')}</svg>`, ...total };
}
