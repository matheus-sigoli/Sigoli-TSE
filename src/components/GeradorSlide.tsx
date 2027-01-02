'use client';
/** Slide eleitoral 1920 × 1080 (ADR 0067): os dois primeiros em destaque nos lados, o mapa da tela no meio e até três
 * concorrentes embaixo; no modelo legislativo (ADR 0082), os partidos com as cadeiras à esquerda e o mapa à direita. Fundo em degradê com as cores dos dois primeiros (fortes nos lados, fracas no meio); atrás da foto,
 * um quadro na cor do partido. As fotos não saem do site: quem monta o slide escolhe a imagem no próprio computador. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Montserrat, DM_Sans } from 'next/font/google';
import { mapaMenor, ouvirMapaMenor, guardarMapaMenor } from '@/lib/mapaMenor';
import { tirarFundo } from '@/lib/tirarFundo';
import { arco } from '@/lib/arco';

const montserrat = Montserrat({ subsets: ['latin'], weight: ['400', '700', '800', '900'], display: 'swap' });
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['300', '400', '700'], style: ['normal', 'italic'], display: 'swap' });

export interface CandidatoSlide {
  /** nome completo do cadastro do TSE (ADR 0141): o modelo «destaque» separa o nome mais conhecido */
  nomeCompleto?: string;
  nome: string;
  partido: string;
  /** 0–1 */
  pct: number;
  votos: number;
  cor: string;
  vice?: string;
  /** «Vencedor em 2.905 municípios» */
  vitorias?: string;
  coligacao?: string;
  composicao?: string;
  eleito?: boolean;
  segundoTurno?: boolean;
  /** chave da logo do partido em public/logos/manifest.json (ADR 0072); sem ela, a sigla */
  logo?: string;
  /** chave da logo da coligação (vale no lugar da do partido quando existe, ADR 0076) */
  logoCol?: string;
  /** cadeiras conquistadas (modelo legislativo, ADR 0082) */
  cadeiras?: number;
}
export interface DadosSlide {
  ano: string;
  /** «Primeiro turno», «Segundo turno», «Turno único»… */
  turno: string;
  local: string;
  /** «Eleições presidenciais» */
  tipo: string;
  cands: CandidatoSlide[];
  /** arquivo baixado, sem extensão */
  arquivo: string;
  /** código do país das logos (br, es, jp…) */
  pais?: string;
  /** cargo da eleição (slug): as fotos do acervo e da pasta só vêm da subpasta desse cargo (ou de fora de subpasta) */
  cargo?: string;
  /** UF do recorte: a foto de uma subpasta de estado («Governador - São Paulo») só vale para ele */
  uf?: string;
  /** eleição legislativa: o slide abre no modelo das cadeiras (ADR 0082) */
  legislativo?: boolean;
  /** data da eleição («28/05/2023»), o subtítulo do modelo legislativo */
  data?: string;
  /** slide da suposição: alerta de que não é resultado real, com o link do site (ADR 0085) */
  suposicao?: boolean;
  /** totais do recorte [aptos, comparecimento, abstenção, válidos, brancos, nulos] (modelo «faixa», ADR 0140) */
  totais?: number[];
  votosPorEleitor?: number;
  /** quem ocupava o cargo (ADR 0138): o slide já abre com ele no canto, com a foto do acervo */
  titular?: { nome: string; partido?: string; /** «Governador eleito» no Senado (ADR 0145); sem ele, «Titular» */ rotulo?: string; /** cargo da foto dele */ cargo?: string };
  /** vagas em disputa (Senado): com 2, o gerador oferece o slide só do 1º colocado */
  vagas?: number;
  /** eleição indireta da ditadura (ADR 0151): o hemiciclo dos votos embaixo do mapa, sem legenda, com o total embaixo */
  diagrama?: { n: number; cor: string }[];
}
/** endereço do site, no alerta dos slides da suposição */
/** «FERNANDO HENRIQUE CARDOSO» → «Fernando Henrique Cardoso» */
const nomeProprio = (n: string) => n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/ (Da|De|Do|Das|Dos|E) /g, (m) => m.toLowerCase()) : n;
export const SITE = 'https://sigoli-tse.dev-matheussigoli.workers.dev';
type MapaSvg = { svg: string; w: number; h: number } | null;
/** public/logos/filiacao.json: {país: {ano: {NOME DO CANDIDATO: {k: chave da logo no manifesto, s: sigla}}}} */
/** foto escolhida no computador: arrastar (dx, dy em fração do quadro), zoom e fundo tirado (ADR 0073) */
type Imagem = HTMLImageElement | HTMLCanvasElement;
interface Foto { orig: HTMLImageElement; semFundo: HTMLCanvasElement | null; usarSemFundo: boolean; z: number; dx: number; dy: number; tirando?: boolean; erro?: boolean; /** veio da pasta de fotos (ADR 0092): o arquivo */ auto?: string }
const imagemDa = (f: Foto): Imagem => (f.usarSemFundo && f.semFundo ? f.semFundo : f.orig);
const larg = (im: Imagem) => (im instanceof HTMLImageElement ? im.naturalWidth : im.width);
const alt = (im: Imagem) => (im instanceof HTMLImageElement ? im.naturalHeight : im.height);
/** foto no quadro: cobre o quadro, presa embaixo; o zoom cresce a partir da base e o arrasto desloca */
/** zoom mínimo: com o fundo original a foto sempre cobre o quadro; sem fundo pode ficar menor (aparece a cor do partido) */
const zMin = (f: Foto) => (f.usarSemFundo && f.semFundo ? 0.3 : 1);
/** o deslocamento preso ao limite (ADR 0077): a foto maior que o quadro não deixa borda vazia; a menor não sai dele */
function limitar(f: Foto, w: number, h: number, centro = false): { z: number; dx: number; dy: number } {
  const im = imagemDa(f), iw = larg(im), ih = alt(im);
  const z = Math.max(zMin(f), f.z);
  const s = Math.max(w / iw, h / ih) * z, dw = iw * s, dh = ih * s;
  // a posição base (dx = dy = 0) e o intervalo permitido, em fração do quadro
  const bx = (w - dw) / 2, by = centro ? (h - dh) / 2 : h - dh;
  const [x0, x1] = dw >= w ? [w - dw, 0] : [0, w - dw];
  const [y0, y1] = dh >= h ? [h - dh, 0] : [0, h - dh];
  const preso = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);
  return { z, dx: (preso(bx + f.dx * w, x0, x1) - bx) / w, dy: (preso(by + f.dy * h, y0, y1) - by) / h };
}
function fotoNoQuadro(g: CanvasRenderingContext2D, f: Foto, x: number, y: number, w: number, h: number, centro = false) {
  const im = imagemDa(f), iw = larg(im), ih = alt(im);
  const l = limitar(f, w, h, centro);
  const s = Math.max(w / iw, h / ih) * l.z, dw = iw * s, dh = ih * s;
  const px = x + (w - dw) / 2 + l.dx * w, py = (centro ? y + (h - dh) / 2 : y + h - dh) + l.dy * h;
  g.drawImage(im, px, py, dw, dh);
}
type Canto = 'dir-baixo' | 'esq-baixo' | 'dir-cima' | 'esq-cima';

const W = 1920, H = 1080;
const FOTO = { w: 470, h: 556, y: 188, r: 30 };
const COL = [73 + FOTO.w / 2, W - 73 - FOTO.w / 2];
const PEQ = { cy: 912, d: 136, anel: 7, gap: 256 };

/** modelos do majoritário (ADR 0140, 0141): «presidencial» (o original), «faixa» e «cartaz» (o modelo «destaque») */
type Modo = 'presidencial' | 'faixa' | 'cartaz' | 'legislativo';
type Ret = { x: number; y: number; w: number; h: number };
interface Lay { fotos: Ret[]; peq: { cx: number; cy: number; d: number }[]; tit: { x: number; y: number; d: number }; mapa: Ret }
/** onde ficam as fotos, os pequenos, o titular e o mapa em cada modelo novo */
/** 2º turno (ADR 0149, modelos 2T do diretor): sem a fileira dos menores, fotos maiores e brancos/nulos embaixo, no meio */
function layout(modo: Modo, nPeq: number, dois = false): Lay | null {
  const meio = (n: number, gap: number, cy: number, d: number) => Array.from({ length: n }, (_, i) => ({ cx: W / 2 + (i - (n - 1) / 2) * gap, cy, d }));
  if (modo === 'faixa') return {
    fotos: [{ x: 30, y: 140, w: 420, h: dois ? 594 : 536 }, { x: W - 450, y: 140, w: 420, h: dois ? 594 : 536 }],
    peq: Array.from({ length: nPeq }, (_, i) => ({ cx: 76 + i * 412, cy: 995, d: 140 })),
    tit: { x: 16, y: 20, d: 92 }, mapa: { x: 480, y: 150, w: 960, h: dois ? 806 : 740 },
  };
  if (modo === 'cartaz') return {
    fotos: dois ? [{ x: 80, y: 146, w: 490, h: 552 }, { x: W - 570, y: 146, w: 490, h: 552 }] : [{ x: 80, y: 170, w: 474, h: 528 }, { x: W - 554, y: 170, w: 474, h: 528 }],
    peq: Array.from({ length: nPeq }, (_, i) => ({ cx: W / 2 + (i - (nPeq - 1) / 2) * 376 - 112, cy: 970, d: 132 })),
    tit: { x: 16, y: 22, d: 92 }, mapa: dois ? { x: 600, y: 140, w: 720, h: 820 } : { x: 600, y: 215, w: 720, h: nPeq ? 660 : 840 },
  };
  return null;
}
/** cor do quadro «Outros candidatos» (ADR 0154) */
const COR_OUTROS = '#8C8C8C';
const MAX_PEQ: Record<Modo, number> = { presidencial: 3, faixa: 4, cartaz: 2, legislativo: 0 };

/** nome em duas linhas (ADR 0141): o mais conhecido (o nome de urna) fica maior. Se o nome de urna é o começo do nome
 * completo («Fernando Henrique» Cardoso), ele vai em cima, grande, e o resto embaixo, menor; se é um sobrenome
 * («Jair Messias» Bolsonaro, «Luiz Inácio» Lula), o que vem antes fica em cima, menor, e ele embaixo, grande. */
export function dividirNome(urna: string, completo?: string): { menor: string; maior: string; maiorEmCima: boolean } {
  const n = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(Boolean);
  const u = urna.trim().split(/\s+/), un = n(urna);
  const c = (completo ?? '').trim().split(/\s+/).filter(Boolean), cn = n(completo ?? '');
  if (c.length > un.length && un.length && un.every((t, i) => cn[i] === t)) return { maior: urna.trim(), menor: c.slice(un.length).join(' '), maiorEmCima: true };
  const fam = un[un.length - 1], pos = fam ? cn.indexOf(fam) : -1;
  if (pos > 0) return { menor: c.slice(0, pos).filter((w) => !/^(d[aeo]s?|e)$/i.test(w) || c.indexOf(w) < pos - 1).join(' '), maior: u[u.length - 1], maiorEmCima: false };
  if (u.length > 1) return { menor: u.slice(0, -1).join(' '), maior: u[u.length - 1], maiorEmCima: false };
  return { menor: '', maior: urna.trim(), maiorEmCima: true };
}

const COR_ELEITO = '#1f9d55', COR_2T = '#1b4fa3', COR_FORA = '#c62828';
const fmtPct = (x: number) => `${(x * 100).toFixed(2).replace('.', ',')}%`;
const fmtVotos = (n: number) => Math.round(n).toLocaleString('pt-BR');
function rgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [128, 128, 128];
}
const rgba = (hex: string, a: number) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
const luz = (hex: string) => { const [r, g, b] = rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
/** escurece a cor (t 0–1) para o fundo não ofuscar o texto branco */
const escurecer = (hex: string, t: number, a = 1) => { const [r, g, b] = rgb(hex); const f = 1 - t; return `rgba(${Math.round(r * f)},${Math.round(g * f)},${Math.round(b * f)},${a})`; };

function carregarImagem(src: string): Promise<HTMLImageElement | null> {
  return new Promise((r) => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = src; });
}

/** nome da pasta da logo: o mesmo de scripts/logos-pastas.py */
import { acharLogos, normalizarChave, pastaLogo } from '@/lib/logos';
export { normalizarChave, pastaLogo };
const chaveLogo = (c: { logo?: string; logoCol?: string }) => (c.logo || c.logoCol ? `${c.logo ?? ''}|${c.logoCol ?? ''}` : undefined);

import { baixarFoto, buscaGoogle, buscarFotos, type FotoAchada } from '@/lib/buscarFoto';
import { type ArquivoFoto, type Pasta, abrirSeletor, acharFoto, daAcervo, daLista, daPasta, guardarPasta, licenca, pastaGuardada, temSeletorDePasta } from '@/lib/pastaFotos';

export default function GeradorSlide({ dados, mapa, aoFechar }: { dados: DadosSlide; mapa: MapaSvg; aoFechar: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [ano, setAno] = useState(dados.ano);
  // modelo do slide (ADR 0082): presidencial (dois em destaque) ou legislativo (cadeiras por partido)
  const [modo, setModo] = useState<Modo>(dados.legislativo || dados.cands.some((c) => (c.cadeiras ?? 0) > 0) ? 'legislativo' : 'presidencial');
  const leg = modo === 'legislativo';
  const [turno, setTurno] = useState(dados.turno || (leg && dados.data ? dados.data : ''));
  // imagem de fundo, desfocada (padrão 30%), atrás da marca d'água; e a bandeira/brasão do canto (legislativo)
  const [fundoImg, setFundoImg] = useState<HTMLImageElement | null>(null);
  const [desfoque, setDesfoque] = useState(30);
  const [bandeira, setBandeira] = useState<HTMLImageElement | null>(null);
  const [nLeg, setNLeg] = useState(Math.min(5, Math.max(1, dados.cands.length)));
  const [governo, setGoverno] = useState<Record<number, boolean>>({ 0: true });
  const [maioriaEd, setMaioriaEd] = useState('');
  const [nomeCad, setNomeCad] = useState(dados.pais === 'es' ? 'ESCAÑOS' : 'ASSENTOS');
  const [local, setLocal] = useState(dados.local);
  const [tipo, setTipo] = useState(dados.tipo);
  // titular (ADR 0138): «Fernando Henrique Cardoso (PSDB)», editável
  const [titular, setTitular] = useState(() => dados.titular ? `${nomeProprio(dados.titular.nome)}${dados.titular.partido ? ` (${dados.titular.partido})` : ''}` : '');
  const [comMapa, setComMapa] = useState(!!mapa);
  // posição do mapa grande: arrastar na prévia (dx, dy em px do slide) e roda do mouse para o tamanho
  const [posMapa, setPosMapa] = useState({ dx: 0, dy: 0, z: 1 });
  const rectMapa = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  // hemiciclo da eleição indireta (ADR 0151): arrastar e roda do mouse, como o mapa
  const [posDiag, setPosDiag] = useState({ dx: 0, dy: 0, z: 1 });
  const rectDiag = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const [nPeq, setNPeq] = useState(Math.min(3, Math.max(0, dados.cands.length - 2)));
  const [fotos, setFotos] = useState<Record<string, Foto>>({});
  // pasta de fotos (ADR 0092): «Nome Ano.png» de uma pasta do computador (ex.: a do Google Drive sincronizada)
  const [pastaFotos, setPastaFotos] = useState<{ nome: string; lista: ArquivoFoto[] } | null>(null);
  const [pastaParada, setPastaParada] = useState<Pasta | null>(null); // lembrada, esperando a licença do navegador
  // acervo do site (ADR 0093): fotos da pasta do Google Drive do projeto; a pasta do computador, se houver, vem antes
  const [acervo, setAcervo] = useState<ArquivoFoto[]>([]);
  useEffect(() => { let vivo = true; daAcervo().then((l) => { if (vivo) setAcervo(l); }); return () => { vivo = false; }; }, []);
  const listaFotos = useMemo(() => [...(pastaFotos?.lista ?? []), ...acervo], [pastaFotos, acervo]);
  useEffect(() => {
    let vivo = true;
    pastaGuardada().then(async (p) => {
      if (!p || !vivo) return;
      if (await licenca(p, false)) { const lista = await daPasta(p); if (vivo) setPastaFotos({ nome: p.name, lista }); } else if (vivo) setPastaParada(p);
    });
    return () => { vivo = false; };
  }, []);
  const [imgMapa, setImgMapa] = useState<HTMLImageElement | null>(null);
  // mapa menor (guardado no menu do mapa): fica pequeno no canto da área do mapa
  const [menor, setMenor] = useState(mapaMenor());
  useEffect(() => ouvirMapaMenor(() => setMenor(mapaMenor())), []);
  const [comMenor, setComMenor] = useState(true);
  const [canto, setCanto] = useState<Canto>('dir-baixo');
  const [tamMenor, setTamMenor] = useState(34);
  const [imgMenor, setImgMenor] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!menor) { setImgMenor(null); return; }
    const url = URL.createObjectURL(new Blob([menor.svg], { type: 'image/svg+xml' }));
    carregarImagem(url).then((im) => { setImgMenor(im); URL.revokeObjectURL(url); });
  }, [menor]);
  const [fontes, setFontes] = useState(false);
  // logos dos partidos (ADR 0068, 0072)
  const [logos, setLogos] = useState<Record<string, HTMLImageElement>>({});
  // sigla do partido pela filiação, para o círculo quando falta a logo
  const [siglasFil, setSiglasFil] = useState<Record<string, string>>({});
  useEffect(() => {
    let vivo = true;
    if (!dados.pais) return;
    (async () => {
      const r: Record<string, HTMLImageElement> = {};
      const siglas: Record<string, string> = {};
      const achadas = await acharLogos(dados.pais!, dados.ano, dados.cands);
      await Promise.all(dados.cands.map(async (c, i) => {
        const k = chaveLogo(c);
        if (!k || r[k]) return;
        if (achadas[i]?.sigla) siglas[k] = achadas[i].sigla!;
        const u = achadas[i]?.url;
        if (!u) return;
        const im = await carregarImagem(u);
        if (im) r[k] = im;
      }));
      if (vivo) { setLogos(r); setSiglasFil(siglas); }
    })();
    return () => { vivo = false; };
  }, [dados]);
  const fM = montserrat.style.fontFamily, fD = dmSans.style.fontFamily;

  useEffect(() => {
    let vivo = true;
    Promise.all([`900 40px ${fM}`, `800 40px ${fM}`, `700 40px ${fM}`, `300 40px ${fD}`, `400 40px ${fD}`, `700 40px ${fD}`, `italic 400 40px ${fD}`].map((f) => document.fonts.load(f)))
      .catch(() => null).then(() => vivo && setFontes(true));
    return () => { vivo = false; };
  }, [fM, fD]);
  useEffect(() => {
    if (!mapa) return;
    const url = URL.createObjectURL(new Blob([mapa.svg], { type: 'image/svg+xml' }));
    carregarImagem(url).then((im) => { setImgMapa(im); URL.revokeObjectURL(url); });
  }, [mapa]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar(); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [aoFechar]);

  // nome e linha de baixo (vice, partido) editáveis por candidato
  const [edit, setEdit] = useState<Record<number, { nome?: string; vice?: string; partidos?: string; cadeiras?: number; menor?: string; maior?: string; emCima?: boolean }>>({});
  const cands = useMemo(() => dados.cands.map((c, i) => ({ ...c, nome: edit[i]?.nome ?? c.nome, vice: edit[i]?.vice ?? c.vice,
    composicao: edit[i]?.partidos ?? c.composicao, cadeiras: edit[i]?.cadeiras ?? c.cadeiras,
    partes: (() => { const d = dividirNome(edit[i]?.nome ?? c.nome, c.nomeCompleto); return { menor: edit[i]?.menor ?? d.menor, maior: edit[i]?.maior ?? d.maior, emCima: edit[i]?.emCima ?? d.maiorEmCima }; })() })), [dados.cands, edit]);
  // legislativo: os partidos pela ordem das cadeiras (depois, dos votos); os índices são os de `cands` (fotos e campos)
  const ordemLeg = useMemo(() => cands.map((_, i) => i).sort((a, b) => (cands[b].cadeiras ?? 0) - (cands[a].cadeiras ?? 0) || cands[b].votos - cands[a].votos), [cands]);
  const totalCad = cands.reduce((t, c) => t + (c.cadeiras ?? 0), 0);
  const maioria = Number(maioriaEd) > 0 ? Number(maioriaEd) : Math.floor(totalCad / 2) + 1;
  /** as linhas do modelo legislativo: as duas primeiras maiores */
  const linhasLeg = useMemo(() => {
    const r: { i: number; x: number; y: number; h: number; grande: boolean }[] = [];
    let y = 152;
    ordemLeg.slice(0, nLeg).forEach((i, k) => { const grande = k < 2, h = grande ? 166 : 130; r.push({ i, x: 43, y, h, grande }); y += h + 18; });
    return r;
  }, [ordemLeg, nLeg]);
  // eleição de duas vagas no Senado (ADR 0145): 1º slide só com o mais votado do recorte e o mapa; o 2º é o completo
  const [soPrimeiro, setSoPrimeiro] = useState(false);
  const so1 = soPrimeiro && modo !== 'legislativo';
  const grandes = cands.slice(0, so1 ? 1 : 2);
  // «Outros candidatos» (ADR 0154): os que sobram somados num quadro sem foto, em cinza, no último lugar de baixo
  const [comOutros, setComOutros] = useState(false);
  const pequenos = useMemo(() => {
    if (so1) return [];
    const max = MAX_PEQ[modo], n = Math.min(nPeq, max);
    if (!comOutros || modo === 'legislativo' || cands.length <= 2 + n && n < max) return cands.slice(2, 2 + n).map((c) => ({ ...c, outros: false }));
    const vis = cands.slice(2, 2 + Math.min(n, max - 1)), resto = cands.slice(2 + vis.length);
    if (!resto.length) return vis.map((c) => ({ ...c, outros: false }));
    const o = { ...resto[0], nome: 'Outros candidatos', nomeCompleto: undefined, partido: '', vice: `${resto.length} candidato${resto.length > 1 ? 's' : ''}`,
      cor: COR_OUTROS, votos: resto.reduce((t, c) => t + c.votos, 0), pct: resto.reduce((t, c) => t + c.pct, 0), vitorias: undefined,
      eleito: false, segundoTurno: false, logo: undefined, logoCol: undefined, coligacao: undefined, composicao: undefined,
      partes: { menor: '', maior: 'Outros candidatos', emCima: false }, outros: true };
    return [...vis.map((c) => ({ ...c, outros: false })), o];
  }, [so1, modo, nPeq, comOutros, cands]);
  // 2º turno: o título diz «segundo», ou só há dois concorrentes sem menores embaixo
  const dois = /segundo|2º/i.test(turno) || (grandes.length === 2 && !pequenos.length);
  const lay = useMemo(() => layout(modo, pequenos.length, dois), [modo, pequenos.length, dois]);
  const definitivo = cands.some((c) => c.eleito || c.segundoTurno);

  const desenhar = useCallback(() => {
    const c = cv.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const fonte = (peso: number | string, px: number, fam: string, it = false) => `${it ? 'italic ' : ''}${peso} ${px}px ${fam}, Arial, sans-serif`;
    /** texto numa linha: diminui até caber em `max` */
    const texto = (s: string, x: number, y: number, o: { peso: number | string; px: number; fam: string; cor?: string; al?: CanvasTextAlign; max?: number; it?: boolean; sombra?: boolean }) => {
      if (!s) return;
      let px = o.px;
      g.font = fonte(o.peso, px, o.fam, o.it);
      while (o.max && g.measureText(s).width > o.max && px > 10) { px -= 1; g.font = fonte(o.peso, px, o.fam, o.it); }
      g.fillStyle = o.cor ?? '#fff'; g.textAlign = o.al ?? 'left'; g.textBaseline = 'alphabetic';
      if (o.sombra) { g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 12; g.shadowOffsetY = 2; }
      g.fillText(s, x, y);
      g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    };
    /** vários pedaços (negrito + itálico) centralizados numa linha */
    const pedacos = (ps: { s: string; peso: number; it?: boolean }[], cx: number, y: number, px: number, fam: string, max: number) => {
      ps = ps.filter((p) => p.s);
      if (!ps.length) return;
      let k = px;
      const larg = () => ps.reduce((t, p) => { g.font = fonte(p.peso, k, fam, p.it); return t + g.measureText(p.s).width; }, 0);
      while (larg() > max && k > 9) k -= 1;
      let x = cx - larg() / 2;
      g.textAlign = 'left'; g.fillStyle = '#fff';
      for (const p of ps) { g.font = fonte(p.peso, k, fam, p.it); g.fillText(p.s, x, y); x += g.measureText(p.s).width; }
    };

    /** hemiciclo da eleição indireta (ADR 0151): a área do mapa perde a parte de baixo para o diagrama e o total */
    const diag = dados.diagrama?.filter((d) => d.n > 0) ?? [];
    rectDiag.current = null;
    const comDiagrama = (a: Ret): Ret => {
      if (!diag.length) return a;
      const hm = a.h * 0.64, hd = a.h - hm - 8, tot = diag.reduce((t, d) => t + d.n, 0);
      const w = Math.min(a.w * 0.86, (hd - 46) * 2) * posDiag.z, h = w / 2, x0 = a.x + (a.w - w) / 2 + posDiag.dx, y0 = a.y + hm + 8 + posDiag.dy;
      rectDiag.current = { x: x0, y: y0, w, h: h + 48 };
      for (const c of arco(diag.map((d) => d.n))) { g.beginPath(); g.arc(x0 + (c.x / 2) * w, y0 + c.y * h, c.r * h, 0, Math.PI * 2); g.fillStyle = diag[c.grupo].cor; g.fill(); }
      texto(tot.toLocaleString('pt-BR'), x0 + w / 2, y0 + h + 40, { peso: 900, px: 40, fam: fM, al: 'center', sombra: true });
      return { x: a.x, y: a.y, w: a.w, h: hm };
    };
    /** texto quebrado em até `n` linhas (o resto com reticências) */
    const linhas = (s: string, cx: number, y: number, n: number, max: number, font: string, passo: number) => {
      g.font = font; g.fillStyle = '#fff'; g.textAlign = 'center';
      const ps = s.split(/(?<=[\/,·-])\s*|\s+/).filter(Boolean);
      const out: string[] = [];
      let atual = '';
      for (const w of ps) {
        const t = atual ? `${atual}${/[\/]$/.test(atual) ? '' : ' '}${w}` : w;
        if (g.measureText(t).width <= max) atual = t; else { if (atual) out.push(atual); atual = w; }
      }
      if (atual) out.push(atual);
      out.slice(0, n).forEach((l, k) => {
        let t = k === n - 1 && out.length > n ? `${l}…` : l;
        while (g.measureText(t).width > max && t.length > 2) t = `${t.slice(0, -2)}…`;
        g.fillText(t, cx, y + k * passo);
      });
    };
    /** modelo legislativo (ADR 0082): partidos com líder, % e cadeiras à esquerda, mapa à direita, governo × oposição embaixo */
    const desenharLegislativo = (tx: typeof texto, fnt: typeof fonte) => {
      const cad = (i: number) => cands[i].cadeiras ?? 0;
      for (const L of linhasLeg) {
        const cand = cands[L.i], s = L.grande ? 1 : 0.8, pw = L.h, bw = L.grande ? 520 : 410, bx = L.x + pw;
        // foto (ou silhueta) num quadro na cor do partido
        const ft = fotos[`c${L.i}`], logoL = chaveLogo(cand) ? logos[chaveLogo(cand)!] : undefined;
        if (!ft && logoL) logoNoQuadro(g, logoL, L.x, L.y, pw, L.h, 0);
        else {
          g.save(); g.beginPath(); g.rect(L.x, L.y, pw, L.h); g.clip();
          g.fillStyle = cand.cor; g.fillRect(L.x, L.y, pw, L.h);
          if (ft) fotoNoQuadro(g, ft, L.x, L.y, pw, L.h); else silhueta(g, L.x + pw / 2, L.y + L.h, pw * 0.8);
          g.restore();
        }
        // faixa na cor do partido
        const fg = g.createLinearGradient(bx, 0, bx + bw, 0);
        fg.addColorStop(0, cand.cor); fg.addColorStop(1, escurecer(cand.cor, 0.22));
        g.fillStyle = fg; g.fillRect(bx, L.y, bw, L.h);
        const tc = luz(cand.cor) > 0.72 ? '#111' : '#fff', tc2 = luz(cand.cor) > 0.72 ? '#222' : '#f1f1f1';
        const logo = chaveLogo(cand) ? logos[chaveLogo(cand)!] : undefined, sigla = (chaveLogo(cand) && siglasFil[chaveLogo(cand)!]) || cand.partido;
        if (ft || !logo) circuloPartido(g, bx + bw - 40 * s, L.y + L.h - 38 * s, 58 * s, cand.cor, sigla, fM, logo);
        tx(cand.nome.toUpperCase(), bx + 10, L.y + 42 * s, { peso: 900, px: 40 * s, fam: fM, cor: tc, max: bw - 20 });
        tx(cand.vice ?? '', bx + 10, L.y + 66 * s, { peso: 300, px: 21 * s, fam: fD, cor: tc2, max: bw - 20 });
        tx(cand.composicao || (cand.vice ? cand.partido : ''), bx + 10, L.y + 86 * s, { peso: 300, px: 15 * s, fam: fD, cor: tc2, max: bw - 90 * s });
        tx(fmtPct(cand.pct), bx + 10, L.y + L.h - 26 * s, { peso: 900, px: 64 * s, fam: fM, cor: tc, max: bw - 20, sombra: tc === '#fff' });
        tx(`${fmtVotos(cand.votos)} votos`, bx + 10, L.y + L.h - 9 * s, { peso: 400, px: 13 * s, fam: fD, cor: tc2, max: bw - 20 });
        // cadeiras: o número em destaque, numa caixa ao lado
        const sw = L.grande ? 112 : 88, sh = L.grande ? 76 : 60, sx = bx + bw, sy = L.y + (L.h - sh) / 2;
        g.fillStyle = escurecer(cand.cor, 0.38); g.fillRect(sx, sy, sw, sh);
        tx(String(cad(L.i)), sx + sw / 2, sy + sh * 0.66, { peso: 900, px: L.grande ? 54 : 42, fam: fM, al: 'center', max: sw - 8 });
        tx(nomeCad.toUpperCase(), sx + sw / 2, sy + sh - 7, { peso: 400, px: L.grande ? 13 : 11, fam: fD, al: 'center', max: sw - 6 });
      }
      if (totalCad <= 0) return;
      // ---- governo × oposição: a barra das cadeiras, governo da esquerda e oposição da direita, e a linha da maioria
      const by = 1010, bh = 20;
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, by, W, bh);
      const gov = ordemLeg.filter((i) => governo[i] && cad(i) > 0), op = ordemLeg.filter((i) => !governo[i] && cad(i) > 0);
      let x = 0;
      for (const i of gov) { const w = (cad(i) / totalCad) * W; g.fillStyle = cands[i].cor; g.fillRect(x, by, w, bh); x += w; }
      let xr = W;
      for (const i of op) { const w = (cad(i) / totalCad) * W; xr -= w; g.fillStyle = cands[i].cor; g.fillRect(xr, by, w, bh); }
      g.save(); g.letterSpacing = '9px'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 4;
      g.font = fnt(800, 15, fM); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText('GOVERNO', 4, by + 16);
      g.textAlign = 'right'; g.fillText('OPOSIÇÃO', W - 4, by + 16);
      g.restore(); g.letterSpacing = '0px';
      const mx = Math.min(W - 3, Math.max(3, (maioria / totalCad) * W));
      g.fillStyle = '#fff'; g.fillRect(mx - 2, by - 8, 4, bh + 12);
      // textos com pedaços de pesos e cores diferentes, alinhados à esquerda, ao centro ou à direita
      const corrida = (ps: { s: string; peso: number; fam: string; cor?: string }[], x0: number, y0: number, px: number, al: 'left' | 'center' | 'right') => {
        const larguras = ps.map((p) => { g.font = fnt(p.peso, px, p.fam); return g.measureText(p.s).width; });
        const tot = larguras.reduce((a, b) => a + b, 0);
        let xx = al === 'left' ? x0 : al === 'right' ? x0 - tot : x0 - tot / 2;
        g.textAlign = 'left';
        ps.forEach((p, k) => { g.font = fnt(p.peso, px, p.fam); g.fillStyle = p.cor ?? '#fff'; g.fillText(p.s, xx, y0); xx += larguras[k]; });
      };
      const claro = (cor: string) => (luz(cor) < 0.35 ? '#ffffff' : cor);
      const corGov = gov.length ? claro(cands[gov[0]].cor) : '#fff', corOp = op.length ? claro(cands[op[0]].cor) : '#fff';
      const govCad = gov.reduce((t, i) => t + cad(i), 0), opCad = totalCad - govCad;
      corrida([{ s: 'Maioria: ', peso: 400, fam: fD }, { s: `${maioria} ${nomeCad.toUpperCase()}`, peso: 800, fam: fM }], Math.min(W - 200, Math.max(200, mx)), by - 16, 24, 'center');
      corrida([{ s: `${govCad} `, peso: 800, fam: fM }, { s: `${nomeCad.toUpperCase()}  `, peso: 400, fam: fD }, { s: 'GOVERNO', peso: 900, fam: fM, cor: corGov }], 12, 1066, 22, 'left');
      corrida([{ s: 'OPOSIÇÃO  ', peso: 900, fam: fM, cor: corOp }, { s: `${nomeCad.toUpperCase()} `, peso: 400, fam: fD }, { s: `${opCad}`, peso: 800, fam: fM }], W - 12, 1066, 22, 'right');
    };
    // ---- fundo: as cores dos dois primeiros, fortes nos lados e fracas no meio (legislativo: cinza escuro)
    const c1 = grandes[0]?.cor ?? '#555555', c2 = grandes[1]?.cor ?? c1;
    g.fillStyle = leg ? '#2a2b2e' : '#1b1c1f'; g.fillRect(0, 0, W, H);
    // imagem de fundo (ADR 0082): cobre o slide, desfocada (desfoque% de 40 px), sob as cores e a marca d'água
    if (fundoImg) {
      const iw = fundoImg.naturalWidth, ih = fundoImg.naturalHeight, b = (desfoque / 100) * 40;
      const sc = Math.max(W / iw, H / ih), dw = iw * sc + b * 4, dh = ih * sc + b * 4;
      g.save(); if (b > 0) g.filter = `blur(${b}px)`;
      g.drawImage(fundoImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
      g.restore();
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, W, H);
    }
    g.save(); if (fundoImg) g.globalAlpha = 0.6;
    if (leg) {
      const lv = g.createLinearGradient(0, 0, 0, H);
      lv.addColorStop(0, 'rgba(0,0,0,0.25)'); lv.addColorStop(0.5, 'rgba(0,0,0,0)'); lv.addColorStop(1, 'rgba(0,0,0,0.35)');
      g.fillStyle = lv; g.fillRect(0, 0, W, H);
    } else {
    const h = g.createLinearGradient(0, 0, W, 0);
    h.addColorStop(0, escurecer(c1, 0.3)); h.addColorStop(0.28, escurecer(c1, 0.5, 0.6));
    h.addColorStop(0.5, 'rgba(38,38,42,0.25)');
    h.addColorStop(0.72, escurecer(c2, 0.5, 0.6)); h.addColorStop(1, escurecer(c2, 0.3));
    g.fillStyle = h; g.fillRect(0, 0, W, H);
    const v = g.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, 'rgba(0,0,0,0.30)'); v.addColorStop(0.35, 'rgba(0,0,0,0)'); v.addColorStop(0.75, 'rgba(0,0,0,0.05)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    const rad = g.createRadialGradient(W / 2, H * 0.45, 80, W / 2, H * 0.45, 760);
    rad.addColorStop(0, 'rgba(255,255,255,0.07)'); rad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rad; g.fillRect(0, 0, W, H);
    }
    g.restore();

    // ---- modelos novos do majoritário (ADR 0140, 0141): «faixa» e «destaque» (cartaz)
    if (lay) {
      const L = lay;
      const marca = () => { g.save(); g.filter = 'blur(7px)'; g.globalAlpha = 0.09; g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = fonte(900, 250, fM); g.letterSpacing = '24px'; g.fillText('SIGOLI', W / 2 + 12, 470); g.restore(); g.letterSpacing = '0px'; };
      const corSelo = (cand: typeof cands[number]) => cand.eleito ? COR_ELEITO : cand.segundoTurno ? COR_2T : definitivo ? COR_FORA : null;
      const pintarSelo = (cand: typeof cands[number], x: number, y: number) => {
        if (cand.eleito) selo(g, x, y, COR_ELEITO, '✓', fM); else if (cand.segundoTurno) selo(g, x, y, COR_2T, '2T', fM); else if (definitivo) selo(g, x, y, COR_FORA, '✕', fM);
      };
      const logoDe = (cand: typeof cands[number]) => (chaveLogo(cand) ? logos[chaveLogo(cand)!] : undefined);
      const siglaDe = (cand: typeof cands[number]) => (chaveLogo(cand) && siglasFil[chaveLogo(cand)!]) || cand.partido;
      const foto = (k: string, r: Ret, cor: string, raio = 0, logo?: HTMLImageElement) => {
        if (!fotos[k] && logo) { logoNoQuadro(g, logo, r.x, r.y, r.w, r.h, raio); return; }
        g.save(); g.beginPath(); if (raio) g.roundRect(r.x, r.y, r.w, r.h, raio); else g.rect(r.x, r.y, r.w, r.h); g.clip();
        g.fillStyle = cor; g.fillRect(r.x, r.y, r.w, r.h);
        const ft = fotos[k];
        if (ft) fotoNoQuadro(g, ft, r.x, r.y, r.w, r.h); else silhueta(g, r.x + r.w / 2, r.y + r.h, Math.min(r.w, r.h) * 0.78);
        g.restore();
      };
      const semFotoComLogo = (k: string, cand: typeof cands[number]) => !fotos[k] && !!logoDe(cand);
      const fotoRedonda = (k: string, q: { cx: number; cy: number; d: number }, cor: string, anel = 6) => {
        const r = q.d / 2;
        g.save(); g.beginPath(); g.arc(q.cx, q.cy, r, 0, Math.PI * 2); g.fillStyle = cor; g.fill(); g.clip();
        const ft = fotos[k];
        if (ft) fotoNoQuadro(g, ft, q.cx - r, q.cy - r, q.d, q.d); else silhueta(g, q.cx, q.cy + r, q.d * 0.8);
        g.restore();
        if (anel) { g.beginPath(); g.arc(q.cx, q.cy, r - anel / 2, 0, Math.PI * 2); g.strokeStyle = cor; g.lineWidth = anel; g.stroke(); }
      };
      /** sem foto (ADR 0154): a logo do partido no lugar da foto, num quadro claro */
      const quadroLogo = (x: number, y: number, w: number, h: number, logo: HTMLImageElement, raio: number) => logoNoQuadro(g, logo, x, y, w, h, raio);
      const mapaEm = (a0: Ret) => {
        rectMapa.current = null;
        // só o mais votado (ADR 0145): o mapa vai do fim da foto até a margem direita
        const a = comDiagrama(so1 ? { x: a0.x, y: a0.y, w: W - 40 - a0.x, h: a0.h } : a0);
        if (!comMapa || !imgMapa) return;
        const pq = comMenor && imgMenor ? tamMenor / 100 : 0;
        const dir = canto.startsWith('dir'), cima = canto.endsWith('cima');
        const grande = pq ? { x: dir ? a.x : a.x + a.w * pq * 0.55, y: a.y, w: a.w * (1 - pq * 0.55), h: a.h } : a;
        const sc = Math.min(grande.w / imgMapa.width, grande.h / imgMapa.height) * posMapa.z;
        const dw = imgMapa.width * sc, dh = imgMapa.height * sc;
        const mx = grande.x + (grande.w - dw) / 2 + posMapa.dx, my = grande.y + (grande.h - dh) / 2 + posMapa.dy;
        rectMapa.current = { x: mx, y: my, w: dw, h: dh };
        g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 24; g.drawImage(imgMapa, mx, my, dw, dh); g.restore();
        if (pq && imgMenor) {
          const mw = a.w * pq, mh = a.h * pq * 1.1;
          const s2 = Math.min(mw / imgMenor.width, mh / imgMenor.height), w2 = imgMenor.width * s2, h2 = imgMenor.height * s2;
          g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 16;
          g.drawImage(imgMenor, dir ? a.x + a.w - w2 : a.x, cima ? a.y : a.y + a.h - h2, w2, h2); g.restore();
        }
      };
      const titularRedondo = (x: number, y: number, d: number) => {
        if (!titular.trim()) return;
        g.save(); g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2); g.clip();
        g.fillStyle = '#d9d9d9'; g.fillRect(x, y, d, d);
        if (fotos.titular) fotoNoQuadro(g, fotos.titular, x, y, d, d, true); else silhueta(g, x + d / 2, y + d, d * 0.8);
        g.restore();
        texto(dados.titular?.rotulo ?? 'Titular', x + d + 12, y + d / 2 - 6, { peso: 400, px: 21, fam: fD, cor: '#eaeaea' });
        texto(titular.toUpperCase(), x + d + 12, y + d / 2 + 26, { peso: 800, px: 27, fam: fM, max: 420 });
      };
      // local com a bandeira/brasão ao lado (direita)
      const localDireita = (yTit: number, yTipo: number, topo: number) => {
        let xl = W - 24;
        if (bandeira) {
          const bw = 122, bh = 84, bx = W - 24 - bw;
          g.save(); g.beginPath(); g.roundRect(bx, topo, bw, bh, 12); g.clip();
          const sc = Math.max(bw / bandeira.naturalWidth, bh / bandeira.naturalHeight), dw = bandeira.naturalWidth * sc, dh = bandeira.naturalHeight * sc;
          g.drawImage(bandeira, bx + (bw - dw) / 2, topo + (bh - dh) / 2, dw, dh); g.restore();
          xl = bx - 16;
        }
        texto(local.toUpperCase(), xl, yTit, { peso: 900, px: 48, fam: fM, al: 'right', max: 600, sombra: true });
        texto(tipo, xl, yTipo, { peso: 400, px: 24, fam: fD, al: 'right', cor: '#eaeaea', max: 600 });
      };
      const semPalavra = (c?: string) => (c ?? '').replace(/^coliga[çc][ãa]o\s+/i, '').trim();
      const vit = (cand: typeof cands[number]) => cand.vitorias ? `(${cand.vitorias})` : '';
      const pctTxt = (cand: typeof cands[number]) => fmtPct(cand.pct);

      if (modo === 'faixa') {
        // faixa do meio: cor do 1º à esquerda, cinza no centro, cor do 2º à direita
        g.fillStyle = '#26272a'; g.fillRect(0, 0, W, H);
        const f = g.createLinearGradient(0, 0, W, 0);
        f.addColorStop(0, escurecer(c1, 0.35)); f.addColorStop(0.42, 'rgba(85,85,88,1)'); f.addColorStop(0.58, 'rgba(85,85,88,1)'); f.addColorStop(1, escurecer(c2, 0.35));
        const yB = dois ? 972 : 906, dy = dois ? 58 : 0; // 2º turno: a faixa do meio desce até 972 e tudo desce 58
        g.fillStyle = f; g.fillRect(0, 136, W, yB - 134);
        if (fundoImg) { g.save(); g.globalAlpha = 0.25; const iw = fundoImg.naturalWidth, ih = fundoImg.naturalHeight, sc = Math.max(W / iw, 772 / ih); g.filter = `blur(${(desfoque / 100) * 40}px)`; g.drawImage(fundoImg, (W - iw * sc) / 2, 136 + (yB - 134 - ih * sc) / 2, iw * sc, ih * sc); g.restore(); }
        g.fillStyle = '#232427'; g.fillRect(0, 0, W, 134);
        g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(0, 134, W, 3); g.fillRect(0, yB, W, 3);
        g.fillStyle = '#3a3b3e'; g.fillRect(0, yB + 3, W, H - yB - 3);
        marca();
        texto(ano, W / 2, 92, { peso: 900, px: 92, fam: fM, al: 'center', max: 560, sombra: true });
        texto(turno, W / 2, 124, { peso: 300, px: 28, fam: fD, al: 'center', cor: '#e4e4e4', max: 560 });
        localDireita(76, 104, 24);
        titularRedondo(L.tit.x, L.tit.y, L.tit.d);
        mapaEm(L.mapa);
        grandes.forEach((cand, i) => {
          const r = L.fotos[i], esq = i === 0, x = esq ? 30 : W - 30, al: CanvasTextAlign = esq ? 'left' : 'right';
          foto(`c${i}`, r, cand.cor, 0, logoDe(cand));
          pintarSelo(cand, esq ? r.x + r.w : r.x, r.y + 26);
          if (!semFotoComLogo(`c${i}`, cand)) circuloPartido(g, esq ? r.x + 72 : r.x + r.w - 72, r.y + r.h - 38, 60, cand.cor, siglaDe(cand), fM, logoDe(cand));
          texto(cand.nome.toUpperCase(), x, 720 + dy, { peso: 900, px: 40, fam: fM, al, max: 520, sombra: true });
          texto(cand.vice ?? '', x, 746 + dy, { peso: 300, px: 18, fam: fD, al, cor: '#d6d6d6', max: 520 });
          texto(pctTxt(cand), x, 822 + dy, { peso: 900, px: 84, fam: fM, al, max: 520, sombra: true });
          texto(`${fmtVotos(cand.votos)} votos`, x, 856 + dy, { peso: 400, px: 22, fam: fD, al, max: 520 });
          texto(vit(cand), x, 872 + dy, { peso: 300, px: 13, fam: fD, al, cor: '#cfcfcf', max: 520 });
          if (cand.coligacao || cand.composicao) {
            const ps = [{ s: cand.coligacao ? `Coligação (${semPalavra(cand.coligacao)}): ` : '', peso: 400, it: true }, { s: cand.composicao ?? '', peso: 800 }].filter((p) => p.s);
            let k = 17; const larg = () => ps.reduce((t, p) => { g.font = fonte(p.peso, k, fD, p.it); return t + g.measureText(p.s).width; }, 0);
            while (larg() > 620 && k > 9) k -= 1;
            let xx = esq ? x : x - larg(); g.textAlign = 'left'; g.fillStyle = '#fff';
            for (const p of ps) { g.font = fonte(p.peso, k, fD, p.it); g.fillText(p.s, xx, 892 + dy); xx += g.measureText(p.s).width; }
          }
        });
        pequenos.forEach((cand, i) => {
          const q = L.peq[i], k = i + 2, x = q.cx + q.d / 2 + 12;
          if (cand.outros) {
            const cx = pequenos.length === 1 ? W / 2 : q.cx - q.d / 2 + (q.d + 262) / 2;
            texto('OUTROS CANDIDATOS', cx, 1000, { peso: 800, px: 19, fam: fM, al: 'center', max: 380 });
            texto(pctTxt(cand), cx, 1046, { peso: 900, px: 44, fam: fM, al: 'center', max: 380 });
            texto(`${fmtVotos(cand.votos)} votos`, cx, 1064, { peso: 400, px: 13, fam: fD, al: 'center', max: 380 });
            texto(cand.vice ?? '', cx, 1076, { peso: 300, px: 10, fam: fD, al: 'center', cor: '#cfcfcf', max: 380 });
            return;
          }
          if (!fotos[`c${k}`] && logoDe(cand)) quadroLogo(q.cx - q.d / 2, q.cy - q.d / 2, q.d, q.d, logoDe(cand)!, 0);
          else { fotoRedonda(`c${k}`, q, cand.cor, 0); circuloPartido(g, q.cx + q.d * 0.34, q.cy + q.d * 0.34, 46, cand.cor, siglaDe(cand), fM, logoDe(cand)); }
          texto(cand.nome.toUpperCase(), x, 966, { peso: 800, px: 19, fam: fM, max: 250 });
          texto(cand.vice ?? '', x, 981, { peso: 300, px: 10, fam: fD, cor: '#d6d6d6', max: 250 });
          texto(pctTxt(cand), x, 1022, { peso: 900, px: 44, fam: fM, max: 250 });
          texto(`${fmtVotos(cand.votos)} votos`, x, 1040, { peso: 400, px: 13, fam: fD, max: 250 });
          texto(vit(cand), x, 1053, { peso: 300, px: 10, fam: fD, cor: '#cfcfcf', max: 250 });
        });
        // brancos, nulos, abstenção e comparecimento (quando o arquivo tem)
        const t = dados.totais, vpe = dados.votosPorEleitor || 1;
        if (t && (t[0] || t[4] || t[5])) {
          const base = (t[1] || 1) * vpe, linhasT: [string, string][] = [];
          if (t[4] || t[5]) { linhasT.push(['BRANCOS:', `${fmtVotos(t[4])} (${fmtPct(t[4] / base)})`]); linhasT.push(['NULOS:', `${fmtVotos(t[5])} (${fmtPct(t[5] / base)})`]); }
          if (t[0]) { linhasT.push(['ABSTENÇÃO:', `${fmtVotos(t[2])} (${fmtPct(t[2] / t[0])})`]); linhasT.push(['COMPARECIMENTO:', `${fmtVotos(t[1])} (${fmtPct(t[1] / t[0])})`]); }
          linhasT.forEach(([a, b], k) => {
            // 2º turno: no meio da faixa de baixo, alinhados pelos dois-pontos; 1º turno: à direita dos menores
            if (dois) { const y = 1004 + k * 19; texto(a, W / 2 - 4, y, { peso: 400, px: 12, fam: fD, al: 'right', cor: '#e6e6e6' }); texto(b, W / 2 + 4, y, { peso: 800, px: 16, fam: fM, al: 'left', max: 260 }); return; }
            const y = 975 + k * 20;
            texto(b, W - 20, y, { peso: 800, px: 16, fam: fM, al: 'right', max: 200 });
            g.font = fonte(800, 16, fM); const wb = Math.min(200, g.measureText(b).width);
            texto(a, W - 26 - wb, y, { peso: 400, px: 12, fam: fD, al: 'right', cor: '#e6e6e6' });
          });
        }
      } else {
        // «destaque» (modelo 9, ADR 0141): fundo nas cores dos dois, fotos de cantos redondos, nome em duas linhas com o
        // mais conhecido maior, % numa pílula na cor do partido; brancos/nulos sob o ano
        const h0 = g.createLinearGradient(0, 0, W, 0);
        h0.addColorStop(0, escurecer(c1, 0.55)); h0.addColorStop(0.5, '#2c2c2f'); h0.addColorStop(1, escurecer(c2, 0.55));
        g.fillStyle = h0; g.fillRect(0, 0, W, H);
        if (fundoImg) { g.save(); g.globalAlpha = 0.25; const iw = fundoImg.naturalWidth, ih = fundoImg.naturalHeight, sc = Math.max(W / iw, H / ih); g.filter = `blur(${(desfoque / 100) * 40}px)`; g.drawImage(fundoImg, (W - iw * sc) / 2, (H - ih * sc) / 2, iw * sc, ih * sc); g.restore(); }
        const v0 = g.createLinearGradient(0, 0, 0, H); v0.addColorStop(0, 'rgba(0,0,0,0.45)'); v0.addColorStop(0.3, 'rgba(0,0,0,0.05)'); v0.addColorStop(1, 'rgba(0,0,0,0.25)');
        g.fillStyle = v0; g.fillRect(0, 0, W, H);
        marca();
        texto(ano, W / 2, 80, { peso: 900, px: 92, fam: fM, al: 'center', max: 560, sombra: true });
        texto(turno, W / 2, 110, { peso: 300, px: 28, fam: fD, al: 'center', cor: '#e4e4e4', max: 560 });
        localDireita(76, 104, 26);
        titularRedondo(L.tit.x, L.tit.y, L.tit.d);
        // brancos, nulos, abstenção e comparecimento, alinhados pelos dois-pontos sob o ano
        const t = dados.totais, vpe = dados.votosPorEleitor || 1;
        if (t && (t[0] || t[4] || t[5])) {
          const base = (t[1] || 1) * vpe, lt: [string, string][] = [];
          if (t[4] || t[5]) { lt.push(['BRANCOS:', `${fmtVotos(t[4])} (${fmtPct(t[4] / base)})`]); lt.push(['NULOS:', `${fmtVotos(t[5])} (${fmtPct(t[5] / base)})`]); }
          if (t[0]) { lt.push(['ABSTENÇÃO:', `${fmtVotos(t[2])} (${fmtPct(t[2] / t[0])})`]); lt.push(['COMPARECIMENTO:', `${fmtVotos(t[1])} (${fmtPct(t[1] / t[0])})`]); }
          lt.forEach(([a, b], k) => { const y = (dois ? 1000 : 144) + k * 19; texto(a, W / 2 - 4, y, { peso: 400, px: 12, fam: fD, al: 'right', cor: '#e6e6e6' }); texto(b, W / 2 + 4, y, { peso: 800, px: 16, fam: fM, al: 'left', max: 260 }); });
        }
        mapaEm(L.mapa);
        const pill = (cx: number, y: number, w: number, h: number, cor: string, s: string, px: number, al: CanvasTextAlign = 'center') => {
          const x0 = al === 'center' ? cx - w / 2 : cx;
          g.save(); g.fillStyle = cor; g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 10; g.beginPath(); g.roundRect(x0, y, w, h, h * 0.18); g.fill(); g.restore();
          texto(s, x0 + w / 2, y + h * 0.84, { peso: 900, px, fam: fM, al: 'center', max: w - 14, cor: luz(cor) > 0.72 ? '#111' : '#fff' });
        };
        // nome em duas linhas: o maior em cima ou embaixo
        const nome2 = (pt: { menor: string; maior: string; emCima: boolean }, x: number, yTopo: number, pxMenor: number, pxMaior: number, max: number, al: CanvasTextAlign) => {
          const l1 = pt.emCima ? pt.maior : pt.menor, l2 = pt.emCima ? pt.menor : pt.maior;
          const p1 = pt.emCima ? pxMaior : pxMenor, p2 = pt.emCima ? pxMenor : pxMaior;
          if (l1) texto(l1.toUpperCase(), x, yTopo + p1 * 0.8, { peso: 900, px: p1, fam: fM, al, max, sombra: true });
          texto(l2.toUpperCase(), x, yTopo + (l1 ? p1 * 0.95 : 0) + p2 * 0.8, { peso: 900, px: p2, fam: fM, al, max, sombra: true });
          return yTopo + (l1 ? p1 * 0.95 : 0) + p2 * 0.95;
        };
        grandes.forEach((cand, i) => {
          const r = L.fotos[i], cx = r.x + r.w / 2;
          foto(`c${i}`, r, escurecer(cand.cor, 0.05), 40, logoDe(cand));
          pintarSelo(cand, i === 0 ? r.x + r.w : r.x, r.y + 22);
          if (!semFotoComLogo(`c${i}`, cand)) circuloPartido(g, cx, r.y + r.h, 64, cand.cor, siglaDe(cand), fM, logoDe(cand));
          let y = nome2(cand.partes, cx, 742, 36, 58, 560, 'center');
          texto(cand.vice ?? '', cx, y + 22, { peso: 300, px: 23, fam: fD, al: 'center', cor: '#d6d6d6', max: 540 });
          pill(cx, y + 34, 376, 106, cand.cor, pctTxt(cand), 92);
          y += 34 + 106;
          texto(`${fmtVotos(cand.votos)} votos`, cx, y + 26, { peso: 400, px: 23, fam: fD, al: 'center', max: 540 });
          y += 26;
          if (cand.vitorias) { texto(vit(cand), cx, y + 19, { peso: 300, px: 15, fam: fD, al: 'center', cor: '#cfcfcf', max: 540 }); y += 19; }
          if (cand.coligacao) { pedacos([{ s: 'COLIGAÇÃO: ', peso: 700 }, { s: semPalavra(cand.coligacao), peso: 400, it: true }], cx, y + 21, 18, fD, 540); y += 21; }
          if (cand.composicao) texto(cand.composicao, cx, y + 21, { peso: 800, px: 17, fam: fD, al: 'center', max: 540 });
        });
        pequenos.forEach((cand, i) => {
          const q = L.peq[i], k = i + 2, x = q.cx + q.d / 2 + 8;
          if (cand.outros) {
            const cx = pequenos.length === 1 ? W / 2 : q.cx - q.d / 2 + (q.d + 218) / 2;
            texto('OUTROS CANDIDATOS', cx, 978, { peso: 900, px: 19, fam: fM, al: 'center', max: 340, sombra: true });
            pill(cx, 986, 164, 46, cand.cor, pctTxt(cand), 38);
            texto(`${fmtVotos(cand.votos)} votos`, cx, 1046, { peso: 400, px: 11, fam: fD, al: 'center', max: 300 });
            texto(cand.vice ?? '', cx, 1058, { peso: 300, px: 9, fam: fD, al: 'center', cor: '#cfcfcf', max: 300 });
            return;
          }
          if (!fotos[`c${k}`] && logoDe(cand)) quadroLogo(q.cx - q.d / 2, q.cy - q.d / 2, q.d, q.d, logoDe(cand)!, 0);
          else { fotoRedonda(`c${k}`, q, cand.cor, 0); circuloPartido(g, q.cx + q.d * 0.34, q.cy + q.d * 0.34, 46, cand.cor, siglaDe(cand), fM, logoDe(cand)); }
          const y = nome2(cand.partes, x, 914, 18, 28, 210, 'left');
          pill(x, y + 2, 164, 46, cand.cor, pctTxt(cand), 38, 'left');
          texto(`${fmtVotos(cand.votos)} votos`, x + 82, y + 62, { peso: 400, px: 11, fam: fD, al: 'center', max: 200 });
          texto(vit(cand), x + 82, y + 74, { peso: 300, px: 9, fam: fD, al: 'center', cor: '#cfcfcf', max: 200 });
        });
      }
      // suposição por cima de tudo (ADR 0085)
      if (dados.suposicao) {
        const site = SITE.replace('https://', '').toUpperCase();
        g.save(); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, H - 30, W, 30); g.restore();
        texto(`SUPOSIÇÃO FEITA COM INTELIGÊNCIA ARTIFICIAL, NÃO É RESULTADO REAL · RESULTADOS REAIS EM ${site}`, W / 2, H - 9, { peso: 700, px: 17, fam: fD, al: 'center', cor: '#ffd54f', max: W - 40 });
      }
      return;
    }

    // ---- marca d'água: «SIGOLI» desfocado, no fundo, logo abaixo do ano
    g.save(); g.filter = 'blur(7px)'; g.globalAlpha = 0.09; g.fillStyle = '#ffffff'; g.textAlign = 'center';
    g.font = fonte(900, 250, fM); g.letterSpacing = '24px';
    g.fillText('SIGOLI', W / 2 + 12, 400);
    g.restore(); g.letterSpacing = '0px';
    // ---- suposição: o alerta no pé do slide (ADR 0085)
    if (dados.suposicao) {
      const site = SITE.replace('https://', '').toUpperCase();
      if (leg) {
        g.save(); g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, H - 40, W, 40); g.restore();
        texto(`SUPOSIÇÃO FEITA COM INTELIGÊNCIA ARTIFICIAL, NÃO É RESULTADO REAL · RESULTADOS REAIS EM ${site}`, W / 2, H - 14, { peso: 700, px: 19, fam: fD, al: 'center', cor: '#ffd54f', max: W - 40 });
      } else {
        // no majoritário o pé do meio é dos candidatos menores: o alerta vai no canto de baixo, à esquerda
        texto('SUPOSIÇÃO FEITA COM INTELIGÊNCIA ARTIFICIAL, NÃO É RESULTADO REAL', 24, H - 40, { peso: 700, px: 16, fam: fD, cor: '#ffd54f', max: 500, sombra: true });
        texto(`RESULTADOS REAIS EM ${site}`, 24, H - 16, { peso: 700, px: 16, fam: fD, cor: '#ffd54f', max: 500, sombra: true });
      }
    }

    // ---- topo
    texto(ano, W / 2, 84, { peso: 900, px: 96, fam: fM, al: 'center', max: 560, sombra: true });
    texto(turno, W / 2, 116, { peso: 300, px: 30, fam: fD, al: 'center', cor: '#e4e4e4', max: 560 });
    // bandeira ou brasão no canto direito (legislativo), com o local ao lado
    let xLocal = W - 30;
    if (leg && bandeira) {
      const bw = 122, bh = 84, bx = W - 26 - bw, by = 26;
      g.save(); g.beginPath(); g.roundRect(bx, by, bw, bh, 12); g.clip();
      const sc = Math.max(bw / bandeira.naturalWidth, bh / bandeira.naturalHeight), dw = bandeira.naturalWidth * sc, dh = bandeira.naturalHeight * sc;
      g.drawImage(bandeira, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
      g.restore();
      xLocal = bx - 16;
    }
    texto(local.toUpperCase(), xLocal, 74, { peso: 900, px: 48, fam: fM, al: 'right', max: 600, sombra: true });
    texto(tipo, xLocal, 104, { peso: 400, px: 24, fam: fD, al: 'right', cor: '#eaeaea', max: 600 });
    if (titular.trim()) {
      const ft = fotos.titular, d = 92, x = 20, y = 20;
      g.save(); g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2); g.clip();
      g.fillStyle = '#d9d9d9'; g.fillRect(x, y, d, d);
      if (ft) fotoNoQuadro(g, ft, x, y, d, d, true); else silhueta(g, x + d / 2, y + d, d * 0.8);
      g.restore();
      texto(dados.titular?.rotulo ?? 'Titular', x + d + 14, 58, { peso: 400, px: 21, fam: fD, cor: '#eaeaea' });
      texto(titular.toUpperCase(), x + d + 14, 90, { peso: 800, px: 27, fam: fM, max: 420 });
    }

    // ---- mapa no meio
    rectMapa.current = null;
    if (comMapa && imgMapa) {
      // só o mais votado (ADR 0145): o mapa ocupa o lado direito inteiro
      const area0 = leg ? { x: 880, y: 140, w: 1010, h: 830 } : so1 ? { x: 660, y: 130, w: W - 720, h: 900 } : { x: 590, y: 140, w: W - 1180, h: (pequenos.length ? 690 : 900) };
      const area = leg ? area0 : comDiagrama(area0);
      const pq = comMenor && imgMenor ? tamMenor / 100 : 0;
      // com o mapa menor, o grande fica com o resto da largura, do lado oposto ao canto escolhido
      const dir = canto.startsWith('dir'), cima = canto.endsWith('cima');
      const grande = pq ? { x: dir ? area.x : area.x + area.w * pq * 0.55, y: area.y, w: area.w * (1 - pq * 0.55), h: area.h } : area;
      const s = Math.min(grande.w / imgMapa.width, grande.h / imgMapa.height) * posMapa.z;
      const dw = imgMapa.width * s, dh = imgMapa.height * s;
      const mx = grande.x + (grande.w - dw) / 2 + posMapa.dx, my = grande.y + (grande.h - dh) / 2 + posMapa.dy;
      rectMapa.current = { x: mx, y: my, w: dw, h: dh };
      g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 24;
      g.drawImage(imgMapa, mx, my, dw, dh);
      g.restore();
      if (pq && imgMenor) {
        const mw = area.w * pq, mh = area.h * pq * 1.1;
        const s2 = Math.min(mw / imgMenor.width, mh / imgMenor.height), w2 = imgMenor.width * s2, h2 = imgMenor.height * s2;
        const x2 = dir ? area.x + area.w - w2 : area.x, y2 = cima ? area.y : area.y + area.h - h2;
        g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 16;
        g.drawImage(imgMenor, x2, y2, w2, h2);
        g.restore();
      }
    }

    if (leg) { desenharLegislativo(texto, fonte); return; }

    // ---- os dois primeiros
    grandes.forEach((cand, i) => {
      const cx = COL[i], x = cx - FOTO.w / 2, ft = fotos[`c${i}`];
      // quadro na cor do partido, atrás da foto
      // cor lisa: a sombra fica por conta da própria foto
      g.save(); g.beginPath(); g.roundRect(x, FOTO.y, FOTO.w, FOTO.h, FOTO.r); g.fillStyle = cand.cor; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 30; g.fill(); g.restore();
      g.save(); g.beginPath(); g.roundRect(x, FOTO.y, FOTO.w, FOTO.h, FOTO.r); g.clip();
      const logoG = chaveLogo(cand) ? logos[chaveLogo(cand)!] : undefined;
      if (ft) fotoNoQuadro(g, ft, x, FOTO.y, FOTO.w, FOTO.h);
      else if (!logoG) silhueta(g, cx, FOTO.y + FOTO.h, FOTO.w * 0.78);
      g.restore();
      if (!ft && logoG) logoNoQuadro(g, logoG, x, FOTO.y, FOTO.w, FOTO.h, FOTO.r);
      // selo: eleito, 2º turno ou fora
      const sx = i === 0 ? x + FOTO.w : x, sy = FOTO.y + 12;
      const corSelo = cand.eleito ? COR_ELEITO : cand.segundoTurno ? COR_2T : definitivo ? COR_FORA : null;
      if (cand.eleito) selo(g, sx, sy, COR_ELEITO, '✓', fM);
      else if (cand.segundoTurno) selo(g, sx, sy, COR_2T, '2T', fM);
      else if (definitivo) selo(g, sx, sy, COR_FORA, '✕', fM);
      // partido: círculo com a sigla, embaixo da foto
      if (ft || !logoG) circuloPartido(g, cx, FOTO.y + FOTO.h - 8, 68, cand.cor, (chaveLogo(cand) && siglasFil[chaveLogo(cand)!]) || cand.partido, fM, chaveLogo(cand) ? logos[chaveLogo(cand)!] : undefined);
      // textos
      texto(cand.nome.toUpperCase(), cx, 818, { peso: 900, px: 58, fam: fM, al: 'center', max: 600, sombra: true });
      texto(cand.vice ?? '', cx, 852, { peso: 300, px: 25, fam: fD, al: 'center', cor: '#d6d6d6', max: 580 });
      // faixa atrás do %: na cor do selo (eleito, 2º turno, fora); sem selo, na cor do partido
      const cf = corSelo ?? cand.cor;
      const fx = i === 0 ? 0 : W - 590, fw = 590, fy = 862, fh = 112;
      const fg = g.createLinearGradient(fx, 0, fx + fw, 0);
      if (i === 0) { fg.addColorStop(0, rgba(cf, 0.95)); fg.addColorStop(0.75, rgba(cf, 0.55)); fg.addColorStop(1, rgba(cf, 0)); }
      else { fg.addColorStop(0, rgba(cf, 0)); fg.addColorStop(0.25, rgba(cf, 0.55)); fg.addColorStop(1, rgba(cf, 0.95)); }
      g.fillStyle = fg; g.fillRect(fx, fy, fw, fh);
      texto(fmtPct(cand.pct), cx, fy + 96, { peso: 900, px: 112, fam: fM, al: 'center', max: 560, sombra: true });
      texto(`${fmtVotos(cand.votos)} votos`, cx, 1004, { peso: 400, px: 27, fam: fD, al: 'center', max: 560 });
      let y = 1027;
      if (cand.vitorias) { texto(`(${cand.vitorias})`, cx, y, { peso: 300, px: 19, fam: fD, al: 'center', cor: '#cfcfcf', max: 560 }); y += 23; }
      if (cand.coligacao) { pedacos([{ s: 'COLIGAÇÃO: ', peso: 700 }, { s: cand.coligacao, peso: 400, it: true }], cx, y, 19, fD, 560); y += 23; }
      if (cand.composicao) linhas(cand.composicao, cx, y, 2, 560, `700 16px ${fD}, Arial, sans-serif`, 19);
    });

    // ---- os pequenos, embaixo do mapa
    pequenos.forEach((cand, i) => {
      const k = i + 2, cx = W / 2 + (i - (pequenos.length - 1) / 2) * PEQ.gap, ft = fotos[`c${k}`];
      const r = PEQ.d / 2;
      if (cand.outros) {
        texto('OUTROS CANDIDATOS', cx, 1010, { peso: 800, px: 20, fam: fM, al: 'center', max: PEQ.gap - 16 });
        texto(fmtPct(cand.pct), cx, 1046, { peso: 900, px: 36, fam: fM, al: 'center', max: PEQ.gap - 16 });
        texto(`${fmtVotos(cand.votos)} votos · ${cand.vice}`, cx, 1066, { peso: 400, px: 13, fam: fD, al: 'center', cor: '#e0e0e0', max: PEQ.gap - 16 });
        return;
      }
      const logoP = chaveLogo(cand) ? logos[chaveLogo(cand)!] : undefined;
      if (!ft && logoP) {
        logoNoQuadro(g, logoP, cx - r, PEQ.cy - r, PEQ.d, PEQ.d, 0);
      } else {
      g.save(); g.beginPath(); g.arc(cx, PEQ.cy, r, 0, Math.PI * 2); g.fillStyle = cand.cor; g.fill(); g.clip();
      if (ft) fotoNoQuadro(g, ft, cx - r, PEQ.cy - r, PEQ.d, PEQ.d);
      else silhueta(g, cx, PEQ.cy + r, PEQ.d * 0.8);
      g.restore();
      g.beginPath(); g.arc(cx, PEQ.cy, r - PEQ.anel / 2, 0, Math.PI * 2); g.strokeStyle = cand.cor; g.lineWidth = PEQ.anel; g.stroke();
      circuloPartido(g, cx + r * 0.72, PEQ.cy + r * 0.72, 40, cand.cor, (chaveLogo(cand) && siglasFil[chaveLogo(cand)!]) || cand.partido, fM, logoP);
      }
      texto(cand.nome.toUpperCase(), cx, 1010, { peso: 800, px: 20, fam: fM, al: 'center', max: PEQ.gap - 16 });
      texto(fmtPct(cand.pct), cx, 1046, { peso: 900, px: 36, fam: fM, al: 'center', max: PEQ.gap - 16 });
      texto(`${fmtVotos(cand.votos)} votos`, cx, 1066, { peso: 400, px: 13, fam: fD, al: 'center', cor: '#e0e0e0', max: PEQ.gap - 16 });
    });
  }, [ano, turno, local, tipo, titular, comMapa, imgMapa, posMapa, comMenor, imgMenor, canto, tamMenor, grandes, pequenos, fotos, logos, siglasFil, definitivo, fM, fD,
    leg, fundoImg, desfoque, bandeira, linhasLeg, cands, ordemLeg, governo, totalCad, maioria, nomeCad, dados.suposicao, lay, modo, dados.totais, dados.votosPorEleitor, so1, dados.titular?.rotulo, dois, dados.diagrama, posDiag]);

  useEffect(() => { if (fontes) desenhar(); }, [fontes, desenhar]);

  const escolherFoto = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    carregarImagem(url).then((im) => { if (im) setFotos((x) => ({ ...x, [k]: { orig: im, semFundo: null, usarSemFundo: false, z: 1, dx: 0, dy: 0 } })); });
  };
  const escolherImagem = (definir: (im: HTMLImageElement | null) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    carregarImagem(URL.createObjectURL(f)).then(definir);
  };
  const fotoDaWeb = (k: string) => async (url: string) => {
    const b = await baixarFoto(url);
    const im = b ? await carregarImagem(b) : null;
    if (im) setFotos((x) => ({ ...x, [k]: { orig: im, semFundo: null, usarSemFundo: false, z: 1, dx: 0, dy: 0 } }));
    return !!im;
  };
  const mudarFoto = (k: string, m: Partial<Foto>) => setFotos((x) => (x[k] ? { ...x, [k]: { ...x[k], ...m } } : x));
  const alternarFundo = async (k: string) => {
    const f = fotos[k];
    if (!f) return;
    if (f.semFundo) { mudarFoto(k, { usarSemFundo: !f.usarSemFundo }); return; }
    mudarFoto(k, { tirando: true, erro: false });
    try { const c = await tirarFundo(f.orig); mudarFoto(k, { semFundo: c, usarSemFundo: true, tirando: false }); }
    catch { mudarFoto(k, { tirando: false, erro: true }); }
  };

  // arrastar a foto direto na prévia e girar a roda para o zoom
  const regioes = useCallback(() => {
    const r: { k: string; x: number; y: number; w: number; h: number }[] = [];
    if (titular.trim()) r.push({ k: 'titular', x: 20, y: 20, w: 92, h: 92 });
    if (leg) { for (const L of linhasLeg) r.push({ k: `c${L.i}`, x: L.x, y: L.y, w: L.h, h: L.h }); return r; }
    if (lay) {
      grandes.forEach((_, i) => r.push({ k: `c${i}`, ...lay.fotos[i] }));
      pequenos.forEach((p, i) => { if (p.outros) return; const q = lay.peq[i]; r.push({ k: `c${i + 2}`, x: q.cx - q.d / 2, y: q.cy - q.d / 2, w: q.d, h: q.d }); });
      if (r[0]?.k === 'titular' && !lay.tit.d) r.shift();
      else if (r[0]?.k === 'titular') r[0] = { k: 'titular', x: lay.tit.x, y: lay.tit.y, w: lay.tit.d, h: lay.tit.d };
      return r;
    }
    grandes.forEach((_, i) => r.push({ k: `c${i}`, x: COL[i] - FOTO.w / 2, y: FOTO.y, w: FOTO.w, h: FOTO.h }));
    pequenos.forEach((p, i) => { if (p.outros) return; const cx = W / 2 + (i - (pequenos.length - 1) / 2) * PEQ.gap; r.push({ k: `c${i + 2}`, x: cx - PEQ.d / 2, y: PEQ.cy - PEQ.d / 2, w: PEQ.d, h: PEQ.d }); });
    return r;
  }, [titular, grandes, pequenos, leg, linhasLeg, lay]);
  const ponto = (e: { clientX: number; clientY: number }) => {
    const b = cv.current!.getBoundingClientRect();
    return { x: ((e.clientX - b.left) * W) / b.width, y: ((e.clientY - b.top) * H) / b.height };
  };
  const achar = (p: { x: number; y: number }) => regioes().find((q) => fotos[q.k] && p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h);
  const arrasto = useRef<{ k: string; x: number; y: number; w: number; h: number; dx: number; dy: number; id: number; centro: boolean } | null>(null);
  const dentroDoDiag = (p: { x: number; y: number }) => { const r = rectDiag.current; return !!r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; };
  const dentroDoMapa = (p: { x: number; y: number }) => { const r = rectMapa.current; return !!r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; };
  // limite do arrasto do mapa: ele pode subir ou descer até metade da altura e ir um pouco para os lados
  const prenderMapa = (m: { dx: number; dy: number; z: number }) => ({ z: m.z, dx: Math.max(-260, Math.min(260, m.dx)), dy: Math.max(-H / 2, Math.min(H / 2, m.dy)) });
  const toque = useRef<{ x: number; y: number } | null>(null);
  // clicar (sem arrastar) num candidato, no título ou no titular leva aos campos dele (ADR 0077)
  const campos = useRef<Record<string, HTMLElement | null>>({});
  const [realce, setRealce] = useState<string | null>(null);
  const alvoDoClique = (p: { x: number; y: number }): string => {
    if (titular.trim() && p.x <= 130 && p.y <= 130) return 'titular';
    if (leg) {
      for (const L of linhasLeg) if (p.x <= 880 && p.y >= L.y && p.y <= L.y + L.h) return `c${L.i}`;
      return p.y >= 980 ? 'governo' : 'geral';
    }
    if (lay) {
      for (let i = 0; i < grandes.length; i++) { const f = lay.fotos[i], esq = i === 0; if ((esq ? p.x <= f.x + f.w + 120 : p.x >= f.x - 120) && p.y >= f.y - 20 && p.y < (modo === 'faixa' ? 906 : H)) return `c${i}`; }
      for (let i = 0; i < pequenos.length; i++) { const q = lay.peq[i]; if (!pequenos[i].outros && Math.abs(p.x - q.cx - 120) <= 200 && Math.abs(p.y - q.cy) <= 90) return `c${i + 2}`; }
      return 'geral';
    }
    for (let i = 0; i < grandes.length; i++) if (Math.abs(p.x - COL[i]) <= 300 && p.y >= FOTO.y - 20) return `c${i}`;
    for (let i = 0; i < pequenos.length; i++) {
      if (pequenos[i].outros) continue;
      const cx = W / 2 + (i - (pequenos.length - 1) / 2) * PEQ.gap;
      if (Math.abs(p.x - cx) <= PEQ.gap / 2 && p.y >= PEQ.cy - PEQ.d / 2 - 10) return `c${i + 2}`;
    }
    return 'geral';
  };
  const irPara = (k: string) => {
    const el = campos.current[k];
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.querySelector<HTMLInputElement>('input[type="text"], input:not([type])')?.focus({ preventScroll: true });
    setRealce(k);
    window.setTimeout(() => setRealce((x) => (x === k ? null : x)), 1600);
  };
  const [sobre, setSobre] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const aoApertar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = ponto(e), q = achar(p);
    toque.current = { x: e.clientX, y: e.clientY };
    if (!q && dentroDoDiag(p)) {
      arrasto.current = { k: 'diag', x: p.x, y: p.y, w: 1, h: 1, dx: posDiag.dx, dy: posDiag.dy, id: e.pointerId, centro: false };
      e.currentTarget.setPointerCapture(e.pointerId);
      setArrastando(true);
      return;
    }
    if (!q && dentroDoMapa(p)) {
      arrasto.current = { k: 'mapa', x: p.x, y: p.y, w: 1, h: 1, dx: posMapa.dx, dy: posMapa.dy, id: e.pointerId, centro: false };
      e.currentTarget.setPointerCapture(e.pointerId);
      setArrastando(true);
      return;
    }
    if (!q) return;
    const centro = q.k === 'titular';
    const l = limitar(fotos[q.k], q.w, q.h, centro);
    arrasto.current = { k: q.k, x: p.x, y: p.y, w: q.w, h: q.h, dx: l.dx, dy: l.dy, id: e.pointerId, centro };
    e.currentTarget.setPointerCapture(e.pointerId);
    setArrastando(true);
  };
  const aoMover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = ponto(e), a = arrasto.current;
    if (!a) { setSobre(!!achar(p) || dentroDoMapa(p) || dentroDoDiag(p)); return; }
    if (a.k === 'diag') { setPosDiag((m) => ({ ...m, dx: Math.max(-W / 2, Math.min(W / 2, a.dx + (p.x - a.x))), dy: Math.max(-H, Math.min(H / 2, a.dy + (p.y - a.y))) })); return; }
    if (a.k === 'mapa') { setPosMapa((m) => prenderMapa({ ...m, dx: a.dx + (p.x - a.x), dy: a.dy + (p.y - a.y) })); return; }
    const f = fotos[a.k];
    if (!f) return;
    // guarda já o valor preso, para que voltar o arrasto responda na hora
    const l = limitar({ ...f, dx: a.dx + (p.x - a.x) / a.w, dy: a.dy + (p.y - a.y) / a.h }, a.w, a.h, a.centro);
    mudarFoto(a.k, { dx: l.dx, dy: l.dy });
  };
  const aoSoltar = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    const t = toque.current;
    toque.current = null;
    const eraMapa = arrasto.current?.k === 'mapa' || arrasto.current?.k === 'diag';
    arrasto.current = null; setArrastando(false);
    if (e && e.type === 'pointerup' && t && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 6 && !eraMapa) irPara(alvoDoClique(ponto(e)));
  };
  const fotosRef = useRef(fotos); fotosRef.current = fotos;
  const acharRef = useRef(achar); acharRef.current = achar;
  const dentroRef = useRef(dentroDoMapa); dentroRef.current = dentroDoMapa;
  const diagRef = useRef(dentroDoDiag); diagRef.current = dentroDoDiag;
  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    const roda = (e: WheelEvent) => {
      const p = ponto(e), q = acharRef.current(p);
      if (!q && diagRef.current(p)) {
        e.preventDefault();
        setPosDiag((m) => ({ ...m, z: Math.min(2.2, Math.max(0.3, m.z * Math.exp(-e.deltaY * 0.0012))) }));
        return;
      }
      if (!q && dentroRef.current(p)) {
        e.preventDefault();
        setPosMapa((m) => ({ ...m, z: Math.min(1.8, Math.max(0.4, m.z * Math.exp(-e.deltaY * 0.0012))) }));
        return;
      }
      if (!q) return;
      e.preventDefault();
      const f = fotosRef.current[q.k];
      const z = Math.min(6, Math.max(zMin(f), f.z * Math.exp(-e.deltaY * 0.0015)));
      const l = limitar({ ...f, z }, q.w, q.h, q.k === 'titular');
      setFotos((x) => ({ ...x, [q.k]: { ...f, z, dx: l.dx, dy: l.dy } }));
    };
    c.addEventListener('wheel', roda, { passive: false });
    return () => c.removeEventListener('wheel', roda);
  }, []);
  const baixar = () => cv.current?.toBlob((b) => {
    if (!b) return;
    const url = URL.createObjectURL(b);
    const a = document.createElement('a');
    a.href = url; a.download = `${dados.arquivo}${so1 ? "-mais-votado" : ""}-slide.png`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');

  const comFoto = useMemo(() => cands.slice(0, 2 + nPeq), [cands, nPeq]);
  // pasta de fotos: cada candidato sem foto escolhida à mão recebe a do arquivo «Nome Ano» (ADR 0092)
  const indicesFoto = leg ? linhasLeg.map((L) => L.i) : comFoto.map((_, i) => i);
  const chaveFotos = indicesFoto.map((i) => `${i}:${cands[i]?.nome}`).join('|');
  useEffect(() => {
    if (!listaFotos.length) return;
    let vivo = true;
    for (const i of indicesFoto) {
      const k = `c${i}`, atual = fotosRef.current[k];
      if (atual && !atual.auto) continue; // escolhida à mão: fica
      const f = acharFoto(listaFotos, [cands[i]?.nome ?? '', dados.cands[i]?.nome ?? ''], Number(ano) || Number(dados.ano) || 0, dados.cargo, dados.uf);
      if (!f || atual?.auto === f.arquivo) continue;
      f.abrir().then((arq) => carregarImagem(URL.createObjectURL(arq))).then((im) => {
        if (vivo && im) setFotos((x) => (x[k] && !x[k].auto ? x : { ...x, [k]: { orig: im, semFundo: null, usarSemFundo: false, z: 1, dx: 0, dy: 0, auto: f.arquivo } }));
      });
    }
    return () => { vivo = false; };
  }, [listaFotos, chaveFotos, ano]);
  // foto do titular: a do acervo pelo nome (sem o partido entre parênteses), se não foi escolhida à mão
  const nomeTitular = titular.replace(/\s*\([^)]*\)\s*$/, '').trim();
  useEffect(() => {
    if (!listaFotos.length || !nomeTitular) return;
    const atual = fotosRef.current.titular;
    if (atual && !atual.auto) return;
    const f = acharFoto(listaFotos, [nomeTitular, dados.titular?.nome ?? ''], Number(ano) || Number(dados.ano) || 0, dados.titular?.cargo ?? dados.cargo, dados.uf);
    if (!f || atual?.auto === f.arquivo) return;
    let vivo = true;
    f.abrir().then((arq) => carregarImagem(URL.createObjectURL(arq))).then((im) => {
      if (vivo && im) setFotos((x) => (x.titular && !x.titular.auto ? x : { ...x, titular: { orig: im, semFundo: null, usarSemFundo: false, z: 1, dx: 0, dy: 0, auto: f.arquivo } }));
    });
    return () => { vivo = false; };
  }, [listaFotos, nomeTitular, ano]);
  const escolherPasta = async () => {
    if (temSeletorDePasta()) {
      const p = await abrirSeletor();
      if (!p) return;
      await guardarPasta(p); setPastaParada(null);
      setPastaFotos({ nome: p.name, lista: await daPasta(p) });
    } else inputPasta.current?.click();
  };
  const reabrirPasta = async () => {
    if (pastaParada && (await licenca(pastaParada, true))) { setPastaFotos({ nome: pastaParada.name, lista: await daPasta(pastaParada) }); setPastaParada(null); }
  };
  const inputPasta = useRef<HTMLInputElement>(null);
  const casadas = indicesFoto.filter((i) => fotos[`c${i}`]?.auto).map((i) => `${cands[i].nome}: ${fotos[`c${i}`].auto}`);
  return (
    <div className="slide-fundo" onPointerDown={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
      <div className="slide-janela" role="dialog" aria-modal="true" aria-label="Slide eleitoral">
        <header className="slide-topo">
          <h2>Slide eleitoral</h2>
          <button type="button" className="slide-fechar" onClick={aoFechar} aria-label="Fechar">×</button>
        </header>
        {dados.suposicao ? (
          <p className="slide-alerta" role="note">
            <strong>Atenção:</strong> esta suposição é feita com inteligência artificial e não é resultado real. Para ter os resultados reais, é só abrir o site: <a href={SITE} target="_blank" rel="noopener noreferrer">{SITE.replace('https://', '')}</a>
          </p>
        ) : null}
        <div className="slide-corpo">
          <div className="slide-previa"><canvas ref={cv} width={W} height={H} aria-label="Prévia do slide: arraste uma foto para encaixar, use a roda do mouse para o zoom e clique num candidato para editar os dados dele"
            className={[arrastando ? 'arrastando' : sobre ? 'arrastavel' : '', Object.keys(fotos).length ? 'com-foto' : ''].join(' ').trim() || undefined} onPointerDown={aoApertar} onPointerMove={aoMover} onPointerUp={aoSoltar} onPointerCancel={aoSoltar} onPointerLeave={() => { if (!arrasto.current) setSobre(false); }} /></div>
          <p className="slide-dica slide-dica-previa">Clique num candidato na prévia para editar os dados dele; arraste a foto para encaixar. Arraste o mapa para subir ou descer e use a roda do mouse sobre ele para o tamanho.</p>
          <div className="slide-campos">
            <fieldset className={`slide-geral${realce === 'geral' ? ' realce' : ''}`} ref={(el) => { campos.current.geral = el; }}>
            <legend>Slide</legend>
            <label>Modelo
              <select value={modo} onChange={(e) => setModo(e.target.value as Modo)}>
                <option value="presidencial">Modelo 1 (Sigoli)</option>
                <option value="faixa">Modelo 2 (Brasil Eleitorado)</option>
                <option value="cartaz">Modelo 3 (Acervo Electoral)</option>
                <option value="legislativo">Modelo 1 (Sigoli): legislativo</option>
              </select>
            </label>
            <label>Ano<input value={ano} onChange={(e) => setAno(e.target.value)} /></label>
            <label>{leg ? 'Data ou subtítulo' : 'Turno'}<input value={turno} onChange={(e) => setTurno(e.target.value)} /></label>
            <label>Local<input value={local} onChange={(e) => setLocal(e.target.value)} /></label>
            <label>Eleição<input value={tipo} onChange={(e) => setTipo(e.target.value)} /></label>
            <label>{dados.titular?.rotulo ?? 'Titular'} (opcional)<input value={titular} onChange={(e) => setTitular(e.target.value)} placeholder="Ex.: Fulano (PX)" /></label>
            <div ref={(el) => { campos.current.titular = el; }} className={realce === 'titular' ? 'realce' : undefined}>
            {titular.trim() ? <label className="slide-foto">Foto do titular<input type="file" accept="image/*" onChange={escolherFoto('titular')} /></label> : null}
            {titular.trim() ? <BuscaFoto nome={titular.replace(/\s*\(.*$/, '')} usar={fotoDaWeb('titular')} /> : null}
            {titular.trim() && fotos.titular ? <AjusteFoto f={fotos.titular} mudar={(m) => mudarFoto('titular', m)} fundo={() => alternarFundo('titular')} /> : null}
            </div>
            <label className="slide-check"><input type="checkbox" checked={comMapa} disabled={!mapa} onChange={(e) => setComMapa(e.target.checked)} /> Mapa no meio</label>
            {comMapa && mapa ? (
              <div className="slide-mapa-pos">
                <label>Mapa para cima ou para baixo<input type="range" min={-H / 2} max={H / 2} step={2} value={-posMapa.dy} onChange={(e) => setPosMapa((m) => prenderMapa({ ...m, dy: -Number(e.target.value) }))} /></label>
                <label>Tamanho do mapa ({Math.round(posMapa.z * 100)}%)<input type="range" min={40} max={180} value={Math.round(posMapa.z * 100)} onChange={(e) => setPosMapa((m) => ({ ...m, z: Number(e.target.value) / 100 }))} /></label>
                <button type="button" className="slide-esquecer" onClick={() => setPosMapa({ dx: 0, dy: 0, z: 1 })}>Mapa no lugar de antes</button>
              </div>
            ) : null}
            {dados.diagrama?.length ? (
              <div className="slide-mapa-pos">
                <label>Tamanho do diagrama ({Math.round(posDiag.z * 100)}%)<input type="range" min={30} max={220} value={Math.round(posDiag.z * 100)} onChange={(e) => setPosDiag((m) => ({ ...m, z: Number(e.target.value) / 100 }))} /></label>
                <button type="button" className="slide-esquecer" onClick={() => setPosDiag({ dx: 0, dy: 0, z: 1 })}>Diagrama no lugar de antes</button>
              </div>
            ) : null}
            {leg ? (
              <>
                <label>Partidos na lista
                  <select value={nLeg} onChange={(e) => setNLeg(Number(e.target.value))}>
                    {[1, 2, 3, 4, 5].filter((n) => n <= cands.length).map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
                <label>Nome das cadeiras<input value={nomeCad} onChange={(e) => setNomeCad(e.target.value)} placeholder="ASSENTOS, ESCAÑOS, CADEIRAS…" /></label>
                <label>Maioria ({totalCad} no total)<input type="number" min={1} value={maioriaEd || (totalCad ? String(maioria) : '')} onChange={(e) => setMaioriaEd(e.target.value)} /></label>
              </>
            ) : (<>
              {(dados.vagas ?? 1) > 1 ? <label className="slide-check"><input type="checkbox" checked={soPrimeiro} onChange={(e) => setSoPrimeiro(e.target.checked)} /> Só o mais votado (1º slide das duas vagas)</label> : null}
              {!soPrimeiro ? <label>Concorrentes embaixo
                <select value={nPeq} onChange={(e) => setNPeq(Number(e.target.value))}>
                  {[0, 1, 2, 3, 4].filter((n) => n <= MAX_PEQ[modo] && n <= Math.max(0, cands.length - 2)).map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label> : null}
              {!soPrimeiro && cands.length > 3 ? <label className="slide-check" title="Soma num quadro cinza, sem foto, os candidatos que não aparecem"><input type="checkbox" checked={comOutros} onChange={(e) => setComOutros(e.target.checked)} /> Outros candidatos (somar o resto)</label> : null}
            </>)}
            {leg || lay ? (
              <>
                <label className="slide-foto">Bandeira ou brasão (canto direito)<input type="file" accept="image/*" onChange={escolherImagem(setBandeira)} /></label>
                {bandeira ? <button type="button" className="slide-esquecer" onClick={() => setBandeira(null)}>Tirar a bandeira</button> : null}
              </>
            ) : null}
            <label className="slide-foto">Imagem de fundo (opcional)<input type="file" accept="image/*" onChange={escolherImagem(setFundoImg)} /></label>
            {fundoImg ? (
              <div className="slide-mapa-pos">
                <label>Desfoque do fundo ({desfoque}%)<input type="range" min={0} max={100} value={desfoque} onChange={(e) => setDesfoque(Number(e.target.value))} /></label>
                <button type="button" className="slide-esquecer" onClick={() => setFundoImg(null)}>Tirar a imagem de fundo</button>
              </div>
            ) : null}
            </fieldset>
            {leg ? (
              <fieldset className={`slide-menor${realce === 'governo' ? ' realce' : ''}`} ref={(el) => { campos.current.governo = el; }}>
                <legend>Governo e oposição (barra de baixo)</legend>
                {ordemLeg.filter((i) => (cands[i].cadeiras ?? 0) > 0 || i < 8).slice(0, 16).map((i) => (
                  <label key={i} className="slide-check"><input type="checkbox" checked={!!governo[i]} onChange={(e) => setGoverno((x) => ({ ...x, [i]: e.target.checked }))} />
                    <i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: cands[i].cor, margin: '0 6px 0 2px' }} />{cands[i].partido} ({cands[i].cadeiras ?? 0}) no governo</label>
                ))}
                <p className="slide-dica">Marcados: governo, da esquerda; os outros: oposição, da direita.</p>
              </fieldset>
            ) : null}
            <fieldset className="slide-menor">
              <legend>Mapa menor ao lado</legend>
              {menor ? (
                <>
                  <label className="slide-check"><input type="checkbox" checked={comMenor} onChange={(e) => setComMenor(e.target.checked)} /> Mostrar o mapa guardado</label>
                  <label>Canto
                    <select value={canto} onChange={(e) => setCanto(e.target.value as Canto)}>
                      <option value="dir-baixo">Embaixo, à direita</option><option value="esq-baixo">Embaixo, à esquerda</option>
                      <option value="dir-cima">Em cima, à direita</option><option value="esq-cima">Em cima, à esquerda</option>
                    </select>
                  </label>
                  <label>Tamanho ({tamMenor}%)<input type="range" min={20} max={50} value={tamMenor} onChange={(e) => setTamMenor(Number(e.target.value))} /></label>
                  <button type="button" className="slide-esquecer" onClick={() => guardarMapaMenor(null)}>Esquecer o mapa guardado</button>
                </>
              ) : <p className="slide-dica">Para pôr um mapa mais simples ao lado (por exemplo, os estados), abra esse nível, use «Baixar → Guardar como mapa menor», volte ao nível detalhado e abra o slide de novo.</p>}
            </fieldset>
            <fieldset className="slide-cands">
              <legend>{leg ? 'Partidos: líder, coligação, cadeiras e foto (opcional, fica só no seu navegador)' : 'Candidatos: nome, linha de baixo e foto (opcional, fica só no seu navegador)'}</legend>
              <div className="slide-pasta">
                <button type="button" onClick={escolherPasta}>{pastaFotos ? 'Trocar a pasta de fotos' : 'Usar uma pasta de fotos'}</button>
                {pastaParada && !pastaFotos ? <button type="button" onClick={reabrirPasta}>Abrir de novo «{pastaParada.name}»</button> : null}
                <input ref={inputPasta} type="file" multiple hidden {...{ webkitdirectory: '', directory: '' }} onChange={(e) => { const fs = e.target.files; if (fs?.length) setPastaFotos({ nome: fs[0].webkitRelativePath.split('/')[0] || 'pasta', lista: daLista(fs) }); }} />
                <p className="slide-dica">
                  {acervo.length ? <>O site já tem {acervo.length} fotos de candidatos; as do ano da eleição (ou a mais recente antes dele) entram sozinhas. </> : null}
                  {pastaFotos
                    ? <>Pasta «{pastaFotos.nome}»: {pastaFotos.lista.length} fotos (têm preferência sobre as do site). </>
                    : <>Também dá para usar uma pasta do computador com fotos «Nome Ano», por exemplo «Lula 2022.png»; elas não saem do computador. </>}
                  {listaFotos.length ? (casadas.length ? <>Achadas: {casadas.join('; ')}.</> : 'Nenhuma casou com os candidatos deste slide.') : null}
                </p>
              </div>
              {(leg ? linhasLeg.map((L) => L.i) : comFoto.map((_, i) => i)).map((i) => { const c = cands[i]; return (
                <div key={i} className={`slide-cand${realce === `c${i}` ? ' realce' : ''}`} ref={(el) => { campos.current[`c${i}`] = el; }}>
                  <label className="slide-foto"><span><i style={{ background: c.cor }} />{dados.cands[i].nome}</span>
                    <input type="text" aria-label={leg ? 'Líder no slide' : 'Nome no slide'} value={c.nome} onChange={(e) => setEdit((x) => ({ ...x, [i]: { ...x[i], nome: e.target.value } }))} /></label>
                  {modo === 'cartaz' ? (
                    <div className="slide-nome2">
                      <input type="text" aria-label="Nome menor" placeholder="Parte menor do nome" value={c.partes.menor} onChange={(e) => setEdit((x) => ({ ...x, [i]: { ...x[i], menor: e.target.value } }))} />
                      <input type="text" aria-label="Nome maior (o mais conhecido)" placeholder="Nome mais conhecido (maior)" value={c.partes.maior} onChange={(e) => setEdit((x) => ({ ...x, [i]: { ...x[i], maior: e.target.value } }))} />
                      <label className="slide-check"><input type="checkbox" checked={c.partes.emCima} onChange={(e) => setEdit((x) => ({ ...x, [i]: { ...x[i], emCima: e.target.checked } }))} /> Nome maior em cima</label>
                    </div>
                  ) : null}
                  {i < 2 || leg ? <input type="text" aria-label="Linha abaixo do nome" placeholder={leg ? 'Partido ou coligação' : 'Linha abaixo do nome (vice, partido)'} value={c.vice ?? ''} onChange={(e) => setEdit((x) => ({ ...x, [i]: { ...x[i], vice: e.target.value } }))} /> : null}
                  {leg ? <input type="text" aria-label="Partidos da coligação" placeholder="Partidos da coligação (opcional)" value={c.composicao ?? ''} onChange={(e) => setEdit((x) => ({ ...x, [i]: { ...x[i], partidos: e.target.value } }))} /> : null}
                  {leg ? <label>Cadeiras<input type="number" min={0} value={c.cadeiras ?? 0} onChange={(e) => setEdit((x) => ({ ...x, [i]: { ...x[i], cadeiras: Math.max(0, Number(e.target.value) || 0) } }))} /></label> : null}
                  <input type="file" accept="image/*" aria-label="Foto" onChange={escolherFoto(`c${i}`)} />
                  <BuscaFoto nome={dados.cands[i].nome} usar={fotoDaWeb(`c${i}`)} />
                  {fotos[`c${i}`] ? <AjusteFoto f={fotos[`c${i}`]} mudar={(m) => mudarFoto(`c${i}`, m)} fundo={() => alternarFundo(`c${i}`)} /> : null}
                </div>
              ); })}
              <p className="slide-dica">Sem foto, o quadro fica na cor do partido com uma silhueta. Com foto, arraste-a na prévia para encaixar, use a roda do mouse (ou a barra) para o zoom e «Tirar fundo» para a cor do partido aparecer atrás. O fundo é tirado no seu navegador; a foto não sai do computador.</p>
            </fieldset>
            <button type="button" className="slide-baixar" onClick={baixar}>Baixar PNG (1920 × 1080)</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** «Buscar foto» (ADR 0153): Wikipédia e Câmara dos Deputados, só ao clicar; Google Imagens abre em outra aba */
function BuscaFoto({ nome, usar }: { nome: string; usar: (url: string) => Promise<boolean> }) {
  const [estado, setEstado] = useState<{ carregando?: boolean; achadas?: FotoAchada[]; erro?: string }>({});
  const buscar = async () => {
    setEstado({ carregando: true });
    const achadas = await buscarFotos(nome);
    setEstado(achadas.length ? { achadas } : { erro: 'Nada encontrado na Wikipédia nem na Câmara.' });
  };
  const escolher = async (a: FotoAchada) => {
    setEstado((x) => ({ ...x, erro: undefined }));
    if (!(await usar(a.url))) setEstado((x) => ({ ...x, erro: `Não deu para usar essa foto aqui: abra a página (${a.fonte}), salve a imagem e escolha o arquivo.` }));
  };
  return (
    <div className="slide-busca-foto">
      <button type="button" onClick={buscar} disabled={!nome.trim() || estado.carregando}>{estado.carregando ? 'Buscando…' : 'Buscar foto'}</button>
      <a href={buscaGoogle(nome)} target="_blank" rel="noopener noreferrer">Google Imagens ↗</a>
      {estado.achadas?.map((a) => (
        <span key={a.url}>
          <button type="button" onClick={() => escolher(a)}>{a.fonte}: {a.titulo}</button>{' '}
          <a href={a.pagina} target="_blank" rel="noopener noreferrer" aria-label={`Abrir a página (${a.fonte})`}>↗</a>
        </span>
      ))}
      {estado.erro ? <small>{estado.erro}</small> : null}
    </div>
  );
}

function AjusteFoto({ f, mudar, fundo }: { f: Foto; mudar: (m: Partial<Foto>) => void; fundo: () => void }) {
  return (
    <div className="slide-ajuste-foto">
      <span>Zoom</span>
      <input type="range" min={zMin(f)} max={4} step={0.01} value={f.z} aria-label="Zoom da foto" onChange={(e) => mudar({ z: Number(e.target.value) })} />
      <button type="button" onClick={fundo} disabled={f.tirando}>{f.tirando ? 'Tirando o fundo…' : f.usarSemFundo ? 'Fundo original' : 'Tirar fundo'}</button>
      <button type="button" onClick={() => mudar({ z: 1, dx: 0, dy: 0 })}>Centralizar</button>
      {f.erro ? <span>Não deu para tirar o fundo agora (sem internet para baixar o modelo?).</span> : null}
    </div>
  );
}

function silhueta(g: CanvasRenderingContext2D, cx: number, base: number, z: number) {
  g.save(); g.globalAlpha = 0.33; g.fillStyle = '#fff';
  g.translate(cx - z / 2, base - z); g.scale(z / 100, z / 100);
  g.beginPath(); g.arc(50, 38, 20, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(8, 100); g.quadraticCurveTo(8, 63, 50, 63); g.quadraticCurveTo(92, 63, 92, 100); g.closePath(); g.fill();
  g.restore();
}
function selo(g: CanvasRenderingContext2D, cx: number, cy: number, cor: string, s: string, fam: string) {
  g.beginPath(); g.arc(cx, cy, 27, 0, Math.PI * 2); g.fillStyle = cor; g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${s.length > 1 ? 24 : 30}px ${fam}, Arial, sans-serif`;
  g.fillText(s, cx, cy + 1); g.textBaseline = 'alphabetic';
}
/** a logo do partido no lugar da foto (ADR 0154): quadro claro com a logo inteira, centrada */
function logoNoQuadro(g: CanvasRenderingContext2D, logo: HTMLImageElement, x: number, y: number, w: number, h: number, raio: number) {
  g.save(); g.beginPath(); if (raio) g.roundRect(x, y, w, h, raio); else g.rect(x, y, w, h);
  g.fillStyle = '#f4f4f4'; g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 12; g.fill(); g.restore();
  const lw0 = logo.naturalWidth || logo.width, lh0 = logo.naturalHeight || logo.height;
  if (!lw0 || !lh0) return;
  const s = Math.min((w * 0.8) / lw0, (h * 0.8) / lh0), lw = lw0 * s, lh = lh0 * s;
  g.drawImage(logo, x + (w - lw) / 2, y + (h - lh) / 2, lw, lh);
}

function circuloPartido(g: CanvasRenderingContext2D, cx: number, cy: number, d: number, cor: string, sigla: string, fam: string, logo?: HTMLImageElement) {
  if (logo) {
    // logo com contorno branco que segue o formato dela (ADR 0073): redonda só se a logo for redonda
    const lw0 = logo.naturalWidth || logo.width, lh0 = logo.naturalHeight || logo.height;
    // escala pela área (ADR 0144): a logo larga (PATRIOTA, 7:1) não fica minúscula; limite de 2,4d de largura e 1,05d de altura
    const s = Math.min(Math.sqrt((0.9 * d) ** 2 / (lw0 * lh0)), (d * 2.4) / lw0, (d * 1.05) / lh0), lw = lw0 * s, lh = lh0 * s;
    const spr = contornoLogo(logo, lw, lh, Math.max(3, d / 14));
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = d / 5; g.shadowOffsetY = d / 30;
    g.drawImage(spr, cx - spr.width / 2, cy - spr.height / 2);
    g.restore();
    return;
  }
  g.beginPath(); g.arc(cx, cy, d / 2, 0, Math.PI * 2); g.fillStyle = cor; g.fill(); g.lineWidth = Math.max(3, d / 16); g.strokeStyle = '#fff'; g.stroke();
  const base = sigla.replace(/^partido\s+/i, '').trim();
  const ps = base.split(/[\s/]+/).filter((x) => x.length > 1);
  const s = base.length <= 6 ? base : ps.length > 1 ? ps.map((x) => x[0]).join('').slice(0, 4).toUpperCase() : base.slice(0, 3).toUpperCase();
  let px = d * 0.36;
  g.font = `800 ${px}px ${fam}, Arial, sans-serif`;
  while (g.measureText(s).width > d * 0.8 && px > 7) { px -= 1; g.font = `800 ${px}px ${fam}, Arial, sans-serif`; }
  g.fillStyle = luz(cor) > 0.7 ? '#111' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(s, cx, cy + 1); g.textBaseline = 'alphabetic';
}

/** a logo com um contorno branco de `b` px em volta da parte não transparente (cache por tamanho) */
const contornos = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement>>();
function contornoLogo(logo: HTMLImageElement, lw: number, lh: number, b: number): HTMLCanvasElement {
  const chave = `${Math.round(lw)}x${Math.round(lh)}x${Math.round(b)}`;
  const m = contornos.get(logo) ?? new Map<string, HTMLCanvasElement>();
  contornos.set(logo, m);
  const ja = m.get(chave);
  if (ja) return ja;
  const c = document.createElement('canvas');
  c.width = Math.ceil(lw + 2 * b + 2); c.height = Math.ceil(lh + 2 * b + 2);
  const g = c.getContext('2d')!;
  const x0 = (c.width - lw) / 2, y0 = (c.height - lh) / 2;
  // silhueta engordada: a logo desenhada em volta, em vários ângulos e raios, depois pintada de branco
  for (const r of [b, b * 0.66, b * 0.33]) for (let k = 0; k < 32; k++) {
    const t = (k / 32) * Math.PI * 2;
    g.drawImage(logo, x0 + Math.cos(t) * r, y0 + Math.sin(t) * r, lw, lh);
  }
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  g.drawImage(logo, x0, y0, lw, lh);
  m.set(chave, c);
  return c;
}
