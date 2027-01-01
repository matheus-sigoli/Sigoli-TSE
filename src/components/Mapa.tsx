'use client';
/**
 * Mapa em SVG (ADR 0010). Sem biblioteca de mapas: a malha do IBGE é projetada uma vez
 * (Mercator, src/lib/projecao.ts) e o zoom/arraste é uma transformação no <g> de cima.
 * Sem fundo (o mapa fica direto sobre a página), áreas sem informação em #BDBDBD e bordas brancas (ADR 0004). Camadas, de baixo para cima:
 *   fundo (só o contorno da cidade ou da região, sem preenchimento: o cinza aparecia como uma faixa na beira de dentro) → áreas (cor do vencedor) → linhas (divisas)
 *   → círculos (bairros sem área) → contorno de hover e de seleção.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BORDA_MUNICIPIO, SEM_DADOS } from '@/lib/cores';
import type { Malha } from '@/lib/dados';
import { caixa, caminho, criarProjecao, type Caixa } from '@/lib/projecao';
import { ajustarIlhas, type ModoIlhas } from '@/lib/ilhas';
import { guardarMapaMenor } from '@/lib/mapaMenor';

/** bordas (px na tela e no arquivo): entre municípios (e zonas, bairros, locais) e nas divisas (entre estados) */
// contornos (regra do Matheus): 0,8 px nas divisões maiores (entre cidades, condados, estados) e 0,05 px nas menores
// (entre locais de votação, seções, distritos de votação, freguesias, radios), passado em tracoArea (TRACO_FINO)
const TRACO_MUNICIPIO = 0.1;
/** espessura escolhida pelo usuário (px), guardada no navegador: uma para as divisões finas (locais, seções), outra para as demais */
const CHAVE_TRACO = 'sigoli-traco', CHAVE_TRACO_FINO = 'sigoli-traco-fino';
/** ilhas distantes (ADR 0069) */
const CHAVE_ILHAS = 'sigoli-ilhas';
/** preferência de esconder as divisas (linhas entre estados/regiões), guardada no navegador */
const CHAVE_DIVISAS = 'sigoli-sem-divisas';
const TRACO_DIVISA = 0.8;
/** largura do SVG baixado; o PNG sai com o dobro */
const LARGURA_ARQUIVO = 1600;
const ESCALA_PNG = 2;

interface Props {
  /** muda quando a malha muda (abrangência/nível) */
  chave: string;
  malha: Malha;
  /** geometria de apoio pintada em cinza por baixo (ex.: a cidade, no nível bairros) */
  fundo?: GeoJSON.FeatureCollection | null;
  /** fundo pintado de cinza por baixo das áreas: nos locais de votação antigos, o pedaço de município que as áreas do
   * Atlas (de hoje) não cobrem fica cinza em vez de buraco (ADR 0146) */
  fundoCinza?: boolean;
  /** fundo sem a linha externa (bairros: o contorno da cidade não aparece) */
  semContornoFundo?: boolean;
  /** unidades sem área (bairros do cadastro do TSE): círculos com área ∝ properties.eleitorado */
  pontos?: GeoJSON.FeatureCollection | null;
  cores: Map<string, string> | null;
  selecionado: string | null;
  /** várias unidades somadas (shift + clique): todas ganham o contorno de seleção */
  selecionados?: string[];
  destaque: Set<string> | null;
  /** só a área urbana da cidade aberta (ADR 0116): recorta áreas, linhas e pontos nela e enquadra nela */
  recorte?: GeoJSON.Geometry | null;
  /** começa mostrando só o destaque (as cidades separadas, ?cids=) */
  soRegiaoInicial?: boolean;
  mundo: boolean;
  /** somar = shift + clique: põe ou tira a unidade da soma */
  aoSelecionar: (id: string | null, somar?: boolean) => void;
  /** duplo clique (ou toque duplo) numa área: abrir o detalhe dela */
  aoAbrir?: (id: string) => void;
  descrever: (id: string) => { titulo: string; linha: string } | null;
  /** nome do arquivo SVG baixado (sem a extensão) */
  nomeArquivo?: string;
  /** baixar os resultados da tela numa planilha (CSV, ADR 0026) */
  aoExportar?: () => void;
  /** ilhas distantes (ADR 0069): modo padrão deste mapa e onde guardar a escolha (Brasil: aproximar; os outros: posição real) */
  ilhas?: { padrao: ModoIlhas; escopo: string };
  /** montar um slide 1920×1080 com o mapa da tela (ADR 0067) */
  aoSlide?: (mapa: { svg: string; w: number; h: number } | null) => void;
  /** mapa para a Wikipédia (ADR 0106): o estado com as maiores cidades em detalhe */
  aoWiki?: (mapa: { svg: string; w: number; h: number }) => void;
  /** pedido de slide de fora do mapa (botão da suposição): cada valor novo, maior que zero, chama aoSlide */
  pedidoSlide?: number;
  /** borda entre as áreas, em px (padrão 0,5; locais do estado ou da região: 0,2, com as cidades a 1 px) */
  tracoArea?: number;
}

interface Vista { k: number; x: number; y: number }
interface Item { id: string; d: string }
interface Ponto { id: string; cx: number; cy: number; e: number }

const BBOX_MUNDO: [number, number, number, number] = [-170, -58, 180, 78];
const ZOOM_MAX = 80;

/** No celular a gaveta cobre a parte de baixo do mapa (ver --espiada no CSS). */
const margens = () =>
  typeof window !== 'undefined' && window.innerWidth < 1100
    ? { t: 56, r: 12, b: 30, l: 12 } // o quadro já termina acima da gaveta (CSS: .mapa-canvas { bottom: --espiada }); em cima, a fileira de botões; embaixo, os créditos
    : { t: 24, r: 24, b: 24, l: 24 };

const reduzirMovimento = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function Mapa({ chave, malha: malhaOrig, fundo: fundoOrig = null, pontos: pontosOrig = null, cores, selecionado, selecionados, destaque, recorte = null, soRegiaoInicial = false, mundo, semContornoFundo = false, fundoCinza = false, aoSelecionar, aoAbrir, descrever, nomeArquivo = 'sigoli-mapa', aoExportar, aoSlide, aoWiki, pedidoSlide = 0, ilhas = { padrao: 'real', escopo: 'outros' }, tracoArea: tracoAreaPx = TRACO_MUNICIPIO }: Props) {
  const raiz = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [tam, setTam] = useState({ w: 0, h: 0 });
  const [vista, setVista] = useState<Vista>({ k: 1, x: 0, y: 0 });
  const vistaRef = useRef(vista);
  vistaRef.current = vista;
  const [hover, setHover] = useState<string | null>(null);
  const [dica, setDica] = useState<{ x: number; y: number; titulo: string; linha: string } | null>(null);
  // com uma região escolhida: esconder o resto do mapa (em vez de deixá-lo apagado), também no SVG baixado
  const [soRegiao, setSoRegiao] = useState(soRegiaoInicial);
  // cidades separadas pelo usuário (?cids= no nível dos municípios): já abre só com elas
  useEffect(() => { if (soRegiaoInicial) setSoRegiao(true); }, [soRegiaoInicial, chave]);
  const recortar = soRegiao && !!destaque;
  // esconder as divisas (a malha dos estados por cima das áreas), para ler melhor as áreas pequenas
  const [semDivisas, setSemDivisas] = useState(false);
  useEffect(() => {
    try { setSemDivisas(window.localStorage.getItem(CHAVE_DIVISAS) === '1'); } catch { /* sem armazenamento */ }
  }, []);
  const alternarDivisas = useCallback(() => setSemDivisas((x) => {
    try { window.localStorage.setItem(CHAVE_DIVISAS, x ? '0' : '1'); } catch { /* sem armazenamento */ }
    return !x;
  }), []);
  // ---- espessura das linhas e ilhas distantes (ajustes do usuário, guardados no navegador)
  const fino = tracoAreaPx < TRACO_MUNICIPIO;
  const chaveTraco = fino ? CHAVE_TRACO_FINO : CHAVE_TRACO;
  const [tracoUsuario, setTracoUsuario] = useState<number | null>(null);
  const chaveIlhas = `${CHAVE_ILHAS}-${ilhas.escopo}`;
  const [modoIlhas, setModoIlhas] = useState<ModoIlhas>(ilhas.padrao);
  const [menuAjustes, setMenuAjustes] = useState(false);
  useEffect(() => {
    try {
      const t = parseFloat(window.localStorage.getItem(chaveTraco) ?? '');
      setTracoUsuario(Number.isFinite(t) && t >= 0 ? t : null);
      const m = window.localStorage.getItem(chaveIlhas);
      setModoIlhas(m === 'aproximar' || m === 'ocultar' || m === 'real' ? m : ilhas.padrao);
    } catch { /* sem armazenamento */ }
  }, [chaveTraco, chaveIlhas, ilhas.padrao]);
  const mudarTraco = useCallback((t: number | null) => {
    setTracoUsuario(t);
    try { if (t === null) window.localStorage.removeItem(chaveTraco); else window.localStorage.setItem(chaveTraco, String(t)); } catch { /* sem armazenamento */ }
  }, [chaveTraco]);
  const mudarIlhas = useCallback((m: ModoIlhas) => {
    setModoIlhas(m);
    try { window.localStorage.setItem(chaveIlhas, m); } catch { /* sem armazenamento */ }
  }, [chaveIlhas]);
  const aj = useMemo(() => (mundo ? { malha: malhaOrig, fundo: fundoOrig, pontos: pontosOrig, mudou: false } : ajustarIlhas(malhaOrig, fundoOrig, pontosOrig, modoIlhas)),
    [malhaOrig, fundoOrig, pontosOrig, modoIlhas, mundo]);
  const malha = aj.malha, fundo = aj.fundo, pontos = aj.pontos;
  const temIlhas = useMemo(() => !mundo && ajustarIlhas(malhaOrig, fundoOrig, null, 'ocultar').mudou, [malhaOrig, fundoOrig, mundo]);
  const cb = useRef({ aoSelecionar, aoAbrir, descrever });
  cb.current = { aoSelecionar, aoAbrir, descrever };
  const ultimoClique = useRef<{ id: string | null; t: number }>({ id: null, t: 0 });

  // ---- tamanho do quadro
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setTam({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ---- projeção e caminhos (uma vez por malha)
  const proj = useMemo(() => criarProjecao(mundo ? BBOX_MUNDO : malha.bbox), [malha, mundo]);
  const areas = useMemo<Item[]>(
    () => malha.municipios.features.map((f) => ({ id: String(f.id), d: caminho(f.geometry, proj) })),
    [malha, proj],
  );
  const linhas = useMemo(() => malha.linhas.features.map((f) => caminho(f.geometry, proj)).join(''), [malha, proj]);
  const fundoD = useMemo(() => (fundo ? fundo.features.map((f) => caminho(f.geometry, proj)).join('') : ''), [fundo, proj]);
  const circulos = useMemo<Ponto[]>(
    () => (pontos?.features ?? []).flatMap((f) => {
      if (f.geometry.type !== 'Point') return [];
      const [cx, cy] = proj(f.geometry.coordinates[0], f.geometry.coordinates[1]);
      return [{ id: String(f.id), cx, cy, e: Number(f.properties?.eleitorado) || 0 }];
    }),
    [pontos, proj],
  );
  const dPorId = useMemo(() => new Map(areas.map((a) => [a.id, a.d])), [areas]);

  // caixa do conteúdo (para enquadrar)
  const caixaDe = useCallback(
    (ids: Set<string> | null): Caixa | null => {
      let c: Caixa | null = null;
      const fontes = [...(fundo?.features ?? []), ...malha.municipios.features, ...(pontos?.features ?? [])];
      for (const f of fontes) {
        if (ids && !ids.has(String(f.id))) continue;
        c = caixa(f.geometry, proj, c ?? undefined);
      }
      return c && Number.isFinite(c[0]) ? c : null;
    },
    [malha, fundo, pontos, proj],
  );

  // ---- vista: enquadrar com animação curta
  const anim = useRef(0);
  const irPara = useCallback((alvo: Vista, animar: boolean) => {
    cancelAnimationFrame(anim.current);
    if (!animar || reduzirMovimento()) { setVista(alvo); return; }
    const de = vistaRef.current;
    const t0 = performance.now();
    const passo = (t: number) => {
      const u = Math.min(1, (t - t0) / 380);
      const e = 1 - (1 - u) ** 3; // ease-out
      // interpola em escala log para o zoom não "pular"
      const k = Math.exp(Math.log(de.k) + (Math.log(alvo.k) - Math.log(de.k)) * e);
      setVista({ k, x: de.x + (alvo.x - de.x) * e, y: de.y + (alvo.y - de.y) * e });
      if (u < 1) anim.current = requestAnimationFrame(passo);
    };
    anim.current = requestAnimationFrame(passo);
  }, []);

  // o usuário mexeu no zoom ou arrastou desde o último enquadramento? (ao mudar o tamanho do quadro: se não mexeu,
  // reenquadra; se mexeu, mantém o mesmo ponto no centro)
  const mexeu = useRef(false);
  const enquadrar = useCallback(
    (c: Caixa | null, animar: boolean, folga = 0) => {
      if (!c || !tam.w || !tam.h) return;
      mexeu.current = false;
      const m = margens();
      const w = Math.max(40, tam.w - m.l - m.r - folga * 2), h = Math.max(40, tam.h - m.t - m.b - folga * 2);
      const k = Math.min(w / Math.max(1e-6, c[2] - c[0]), h / Math.max(1e-6, c[3] - c[1]));
      const x = m.l + folga + (w - (c[2] - c[0]) * k) / 2 - c[0] * k;
      const y = m.t + folga + (h - (c[3] - c[1]) * k) / 2 - c[1] * k;
      irPara({ k, x, y }, animar);
    },
    [tam, irPara],
  );

  const dRecorte = useMemo(() => (recorte ? caminho(recorte, proj) : ''), [recorte, proj]);
  const caixaRecorte = useCallback((): Caixa | null => { if (!recorte) return null; const c = caixa(recorte, proj); return Number.isFinite(c[0]) ? c : null; }, [recorte, proj]);
  // zoom mínimo/máximo relativos ao enquadramento inicial
  const kBase = useRef(1);
  useEffect(() => {
    if (!tam.w) return;
    const c = caixaDe(null);
    if (!c) return;
    const m = margens();
    kBase.current = Math.min((tam.w - m.l - m.r) / (c[2] - c[0]), (tam.h - m.t - m.b) / (c[3] - c[1]));
    // com uma região já escolhida (link aberto com ?reg=), começa nela
    const cu = caixaRecorte();
    const cr = destaque ? caixaDe(destaque) : null;
    if (cu) enquadrar(cu, false, 16); else if (cr) enquadrar(cr, false, 16); else enquadrar(c, false);
    setHover(null); setDica(null);
  }, [chave, tam.w > 0, mundo, modoIlhas, dRecorte]);

  // quadro mudou de tamanho (barra lateral arrastada, janela, tela cheia)
  const tamAnterior = useRef(tam);
  useEffect(() => {
    const a = tamAnterior.current;
    tamAnterior.current = tam;
    if (!a.w || !tam.w || (a.w === tam.w && a.h === tam.h)) return;
    const c = caixaDe(null);
    if (c) {
      const m = margens();
      kBase.current = Math.min((tam.w - m.l - m.r) / (c[2] - c[0]), (tam.h - m.t - m.b) / (c[3] - c[1]));
    }
    if (!mexeu.current) {
      const cu = caixaRecorte();
      const cr = destaque ? caixaDe(destaque) : null;
      if (cu) enquadrar(cu, false, 16); else if (cr) enquadrar(cr, false, 16); else enquadrar(c, false);
    } else {
      const v = vistaRef.current;
      setVista({ ...v, x: v.x + (tam.w - a.w) / 2, y: v.y + (tam.h - a.h) / 2 });
    }
  }, [tam.w, tam.h]);

  // região destacada: enquadra nela (ou volta ao todo)
  const primeiraRegiao = useRef(true);
  useEffect(() => {
    if (primeiraRegiao.current) { primeiraRegiao.current = false; if (!destaque) return; }
    if (destaque) enquadrar(caixaDe(destaque), true, 16);
    else if (!mundo) enquadrar(caixaDe(null), true);
  }, [destaque]);

  const zoomEm = useCallback((px: number, py: number, fator: number, animar = false) => {
    const v = vistaRef.current;
    const k = Math.min(kBase.current * ZOOM_MAX, Math.max(kBase.current * 0.6, v.k * fator));
    const f = k / v.k;
    const alvo = { k, x: px - (px - v.x) * f, y: py - (py - v.y) * f };
    mexeu.current = true;
    if (animar) irPara(alvo, true); else { cancelAnimationFrame(anim.current); setVista(alvo); }
  }, [irPara]);

  // ---- roda do mouse (precisa de listener não passivo para impedir a rolagem da página)
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const roda = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const fator = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0018));
      zoomEm(e.clientX - r.left, e.clientY - r.top, fator);
    };
    el.addEventListener('wheel', roda, { passive: false });
    return () => el.removeEventListener('wheel', roda);
  }, [zoomEm]);

  // ---- arrastar, pinça, hover e clique
  const ponteiros = useRef(new Map<number, { x: number; y: number }>());
  const gesto = useRef<{ x: number; y: number; v: Vista; moveu: boolean; dist?: number; meio?: { x: number; y: number }; id?: string | null } | null>(null);

  const idSob = (t: EventTarget | null) => (t instanceof Element ? t.closest('[data-id]')?.getAttribute('data-id') ?? null : null);
  const local = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const aoApertar = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const p = local(e);
    ponteiros.current.set(e.pointerId, p);
    svg.current!.setPointerCapture(e.pointerId);
    cancelAnimationFrame(anim.current);
    if (ponteiros.current.size === 2) {
      const [a, b] = [...ponteiros.current.values()];
      gesto.current = { x: p.x, y: p.y, v: vistaRef.current, moveu: true, dist: Math.hypot(a.x - b.x, a.y - b.y), meio: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    } else gesto.current = { x: p.x, y: p.y, v: vistaRef.current, moveu: false, id: idSob(e.target) };
  };

  const aoMover = (e: React.PointerEvent) => {
    const p = local(e);
    const g = gesto.current;
    if (g && ponteiros.current.has(e.pointerId)) {
      ponteiros.current.set(e.pointerId, p);
      if (ponteiros.current.size === 2 && g.dist && g.meio) {
        const [a, b] = [...ponteiros.current.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const meio = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const k = Math.min(kBase.current * ZOOM_MAX, Math.max(kBase.current * 0.6, g.v.k * (dist / g.dist)));
        const f = k / g.v.k;
        mexeu.current = true;
        setVista({ k, x: meio.x - (g.meio.x - g.v.x) * f, y: meio.y - (g.meio.y - g.v.y) * f });
        return;
      }
      const dx = p.x - g.x, dy = p.y - g.y;
      if (!g.moveu && Math.hypot(dx, dy) > 4) { g.moveu = true; setDica(null); }
      if (g.moveu) { mexeu.current = true; setVista({ k: g.v.k, x: g.v.x + dx, y: g.v.y + dy }); return; }
    }
    if (e.pointerType !== 'mouse') return; // no toque não há hover
    const id = idSob(e.target);
    setHover(id);
    const d = id ? cb.current.descrever(id) : null;
    setDica(d ? { x: p.x, y: p.y, ...d } : null);
  };

  const aoSoltar = (e: React.PointerEvent) => {
    const g = gesto.current;
    ponteiros.current.delete(e.pointerId);
    if (ponteiros.current.size > 0) return;
    gesto.current = null;
    if (g && !g.moveu) {
      // a área vem do momento em que o botão desceu: com a captura do ponteiro, o evento de soltar
      // chega pelo <svg> inteiro (no mouse), e não pela área clicada
      const id = g.id ?? null;
      const agora = performance.now();
      const duplo = id !== null && ultimoClique.current.id === id && agora - ultimoClique.current.t < 420;
      ultimoClique.current = { id, t: duplo ? 0 : agora };
      // o 1º clique seleciona; o 2º, logo em seguida e na mesma área, abre o detalhe
      if (duplo && !e.shiftKey && cb.current.aoAbrir) cb.current.aoAbrir(id);
      else cb.current.aoSelecionar(id, e.shiftKey);
    }
  };

  // ---- teclado: + − 0 e setas
  const aoTeclar = (e: React.KeyboardEvent) => {
    const c = { x: tam.w / 2, y: tam.h / 2 };
    const v = vistaRef.current;
    const passo = 60;
    const acoes: Record<string, () => void> = {
      '+': () => zoomEm(c.x, c.y, 1.5, true),
      '=': () => zoomEm(c.x, c.y, 1.5, true),
      '-': () => zoomEm(c.x, c.y, 1 / 1.5, true),
      '0': () => enquadrar(caixaDe(destaque), true),
      ArrowLeft: () => { mexeu.current = true; setVista({ ...v, x: v.x + passo }); },
      ArrowRight: () => { mexeu.current = true; setVista({ ...v, x: v.x - passo }); },
      ArrowUp: () => { mexeu.current = true; setVista({ ...v, y: v.y + passo }); },
      ArrowDown: () => { mexeu.current = true; setVista({ ...v, y: v.y - passo }); },
      Escape: () => cb.current.aoSelecionar(null),
    };
    const fn = acoes[e.key];
    if (fn) { e.preventDefault(); fn(); }
  };

  // ---- camadas (memorizadas: zoom e hover não redesenham milhares de caminhos)
  const camadaAreas = useMemo(
    () => areas.filter((a) => !recortar || destaque!.has(a.id)).map((a) => (
      <path
        key={a.id}
        data-id={a.id}
        d={a.d}
        fill={cores?.get(a.id) ?? SEM_DADOS}
        fillOpacity={destaque && !destaque.has(a.id) ? 0.28 : 1}
      />
    )),
    [areas, cores, destaque, recortar],
  );
  // só a região: as divisas (ex.: entre estados) ficam recortadas no contorno dela
  const dRegiao = useMemo(() => (recortar ? areas.filter((a) => destaque!.has(a.id)).map((a) => a.d).join('') : ''), [areas, destaque, recortar]);

  // ---- SVG para baixar: o que está no mapa (região sozinha, se for o caso), enquadrado, sem o contorno de seleção.
  // Em SVG ou PNG (o PNG é o mesmo SVG desenhado num canvas, com o dobro da largura)
  const [menuBaixar, setMenuBaixar] = useState(false);
  useEffect(() => {
    if (!menuBaixar) return;
    const fechar = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest?.('.mapa-baixar, .mapa-zoom')) setMenuBaixar(false);
    };
    document.addEventListener('pointerdown', fechar); document.addEventListener('keydown', fechar);
    return () => { document.removeEventListener('pointerdown', fechar); document.removeEventListener('keydown', fechar); };
  }, [menuBaixar]);
  useEffect(() => {
    if (!menuAjustes) return;
    const fechar = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest?.('.mapa-ajustes, .mapa-zoom')) setMenuAjustes(false);
    };
    document.addEventListener('pointerdown', fechar); document.addEventListener('keydown', fechar);
    return () => { document.removeEventListener('pointerdown', fechar); document.removeEventListener('keydown', fechar); };
  }, [menuAjustes]);
  const [aviso, setAvisoBruto] = useState<string | null>(null);
  const setAviso = useCallback((t: string) => { setAvisoBruto(t); setTimeout(() => setAvisoBruto(null), 4000); }, []);
  // so: só estas áreas (as selecionadas no mapa), enquadradas e recortadas como a região
  const montarSvg = useCallback((so?: Set<string>): { svg: string; w: number; h: number } | null => {
    const corte: Set<string> | null = so?.size ? so : recortar ? destaque! : null;
    const visiveis = corte ? areas.filter((a) => corte.has(a.id)) : areas;
    const c = (!corte && caixaRecorte()) || caixaDe(corte);
    if (!c || !visiveis.length) return null;
    const w = c[2] - c[0], h = c[3] - c[1];
    const folga = Math.max(w, h) * 0.02;
    const larg = Math.max(w, h);
    // bordas como no site: 0,5 px entre municípios e 1 px nas divisas (estados), na largura do arquivo (1600 px)
    const px = larg / LARGURA_ARQUIVO;
    const tracoArea = (tracoUsuario ?? tracoAreaPx) * px;
    const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const partes: string[] = [];
    partes.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${(c[0] - folga).toFixed(2)} ${(c[1] - folga).toFixed(2)} ${(w + 2 * folga).toFixed(2)} ${(h + 2 * folga).toFixed(2)}" width="${Math.round(LARGURA_ARQUIVO * (w + 2 * folga) / larg)}" height="${Math.round(LARGURA_ARQUIVO * (h + 2 * folga) / larg)}">`);
    partes.push(`<title>${esc(nomeArquivo)}</title>`);
    const dCorte = so?.size ? visiveis.map((a) => a.d).join('') : dRegiao;
    if (corte) partes.push(`<defs><clipPath id="regiao"><path d="${dCorte}"/></clipPath></defs>`);
    const urb = !corte && dRecorte;
    if (urb) partes.push(`<defs><clipPath id="urbano"><path d="${dRecorte}"/></clipPath></defs>`, `<path d="${dRecorte}" fill="none" stroke="${BORDA_MUNICIPIO}" stroke-width="${tracoArea}"/>`);
    if (fundoD && !corte && !urb) partes.push(`<path d="${fundoD}" fill="${fundoCinza || (!areas.length && circulos.length) ? SEM_DADOS : 'none'}" stroke="${semContornoFundo ? 'none' : BORDA_MUNICIPIO}" stroke-width="${tracoArea}"/>`);
    partes.push(`<g fill-rule="evenodd" stroke="${BORDA_MUNICIPIO}" stroke-width="${tracoArea.toFixed(4)}" stroke-linejoin="round"${urb ? ' clip-path="url(#urbano)"' : ''}>`);
    for (const a of visiveis) {
      const op = !so?.size && destaque && !destaque.has(a.id) ? ' fill-opacity="0.28"' : '';
      partes.push(`<path id="a${esc(a.id)}" d="${a.d}" fill="${cores?.get(a.id) ?? SEM_DADOS}"${op}/>`);
    }
    partes.push('</g>');
    if (linhas && !semDivisas) partes.push(`<path d="${linhas}" fill="none" stroke="${BORDA_MUNICIPIO}" stroke-width="${(TRACO_DIVISA * px).toFixed(4)}" stroke-linejoin="round"${corte ? ' clip-path="url(#regiao)"' : ''}/>`);
    if (circulos.length) {
      const k = kBase.current || 1;
      partes.push(`<g stroke="${BORDA_MUNICIPIO}" stroke-width="${tracoArea.toFixed(4)}" fill-opacity="0.88"${urb ? ' clip-path="url(#urbano)"' : ''}>`);
      for (const p of circulos) {
        if (corte && !corte.has(p.id)) continue;
        partes.push(`<circle cx="${p.cx.toFixed(2)}" cy="${p.cy.toFixed(2)}" r="${(Math.max(2.5, Math.min(24, 0.045 * Math.sqrt(p.e))) / k).toFixed(3)}" fill="${cores?.get(p.id) ?? SEM_DADOS}"/>`);
      }
      partes.push('</g>');
    }
    partes.push('</svg>');
    return { svg: partes.join('\n'), w: Math.round(LARGURA_ARQUIVO * (w + 2 * folga) / larg), h: Math.round(LARGURA_ARQUIVO * (h + 2 * folga) / larg) };
  }, [areas, linhas, circulos, cores, destaque, recortar, dRegiao, dRecorte, caixaRecorte, caixaDe, fundoD, semContornoFundo, fundoCinza, nomeArquivo, tracoAreaPx, tracoUsuario, semDivisas]);
  useEffect(() => {
    if (pedidoSlide > 0 && aoSlide) aoSlide(montarSvg());
    // só quando chega um pedido novo
  }, [pedidoSlide]);

  const sufixo = useRef('');
  const salvar = (blob: Blob, ext: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${nomeArquivo}${sufixo.current}.${ext}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const baixar = useCallback((formato: 'svg' | 'png', soSelecao = false) => {
    setMenuBaixar(false);
    const m = montarSvg(soSelecao ? new Set(selecionados) : undefined);
    if (!m) return;
    const blobSvg = new Blob([m.svg], { type: 'image/svg+xml' });
    sufixo.current = soSelecao ? '-selecao' : '';
    if (formato === 'svg') { salvar(blobSvg, 'svg'); return; }
    const url = URL.createObjectURL(blobSvg);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = m.w * ESCALA_PNG; canvas.height = m.h * ESCALA_PNG;
      const ctx = canvas.getContext('2d');
      if (!ctx) { URL.revokeObjectURL(url); return; }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((b) => { if (b) salvar(b, 'png'); }, 'image/png');
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  }, [montarSvg, selecionados]); // eslint-disable-line react-hooks/exhaustive-deps

  // bordas fixas na tela (vector-effect: non-scaling-stroke): 0,8 px entre municípios e nas divisas, 0,05 px entre locais
  const z = vista.k / (kBase.current || 1);
  const traco = tracoUsuario ?? tracoAreaPx;
  // área do círculo ∝ eleitorado; pequeno na cidade inteira, cresce com o zoom para separar os vizinhos
  const raioPx = (e: number) => Math.max(2.5, Math.min(24, 0.045 * Math.sqrt(e) * Math.min(4, Math.sqrt(z))));

  const dHover = hover ? dPorId.get(hover) : undefined;
  const dSel = selecionados?.length ? selecionados.map((s) => dPorId.get(s) ?? '').join('') : selecionado ? dPorId.get(selecionado) : undefined;
  const cSels = selecionados?.length ? circulos.filter((c) => selecionados.includes(c.id)) : [];
  const cHover = hover ? circulos.find((c) => c.id === hover) : undefined;
  const cSel = selecionado ? circulos.find((c) => c.id === selecionado) : undefined;

  return (
    <div ref={raiz} className="mapa-canvas">
      <svg
        ref={svg}
        className="mapa-svg"
        width={tam.w}
        height={tam.h}
        viewBox={`0 0 ${tam.w || 1} ${tam.h || 1}`}
        role="application"
        aria-roledescription="mapa"
        aria-label="Mapa de resultados. Arraste para mover, use a roda ou + e − para aproximar, clique numa área para ver o resultado."
        tabIndex={0}
        onPointerDown={aoApertar}
        onPointerMove={aoMover}
        onPointerUp={aoSoltar}
        onPointerCancel={aoSoltar}
        onPointerLeave={() => { setHover(null); setDica(null); }}
        onKeyDown={aoTeclar}
      >
        <g transform={`translate(${vista.x},${vista.y}) scale(${vista.k})`}>
          {recortar ? <defs><clipPath id="mapa-regiao"><path d={dRegiao} /></clipPath></defs> : null}
          {dRecorte ? <defs><clipPath id="mapa-recorte"><path d={dRecorte} /></clipPath></defs> : null}
          {dRecorte ? <path className="mapa-fundo" d={dRecorte} /> : null}
          {fundoD && !recortar && !dRecorte ? <path className={`mapa-fundo${semContornoFundo ? ' sem-contorno' : ''}${fundoCinza || (!areas.length && circulos.length) ? ' sob-pontos' : ''}`} d={fundoD} /> : null}
          <g className="mapa-areas" clipPath={dRecorte ? 'url(#mapa-recorte)' : undefined} fillRule="evenodd" stroke={BORDA_MUNICIPIO} strokeWidth={traco} strokeOpacity={areas.length > 2000 ? 0.75 : 0.95}>
            {camadaAreas}
          </g>
          {linhas && !semDivisas ? <path className="mapa-linhas" d={linhas} stroke={BORDA_MUNICIPIO} strokeWidth={TRACO_DIVISA} clipPath={recortar ? 'url(#mapa-regiao)' : dRecorte ? 'url(#mapa-recorte)' : undefined} /> : null}
          {circulos.length ? (
            <g className="mapa-pontos" clipPath={dRecorte ? 'url(#mapa-recorte)' : undefined} stroke={BORDA_MUNICIPIO} strokeWidth={traco}>
              {circulos.filter((c) => !recortar || destaque!.has(c.id)).map((c) => (
                <circle
                  key={c.id}
                  data-id={c.id}
                  cx={c.cx}
                  cy={c.cy}
                  r={raioPx(c.e) / vista.k}
                  fill={cores?.get(c.id) ?? SEM_DADOS}
                  fillOpacity={0.88}
                />
              ))}
            </g>
          ) : null}
          {dHover && hover !== selecionado ? <path className="mapa-hover" d={dHover} /> : null}
          {cHover && hover !== selecionado ? <circle className="mapa-hover" cx={cHover.cx} cy={cHover.cy} r={raioPx(cHover.e) / vista.k} /> : null}
          {dSel ? <path className="mapa-selecao" d={dSel} /> : null}
          {cSel ? <circle className="mapa-selecao" cx={cSel.cx} cy={cSel.cy} r={raioPx(cSel.e) / vista.k} /> : null}
          {cSels.map((c) => <circle key={c.id} className="mapa-selecao" cx={c.cx} cy={c.cy} r={raioPx(c.e) / vista.k} />)}
        </g>
      </svg>

      <div className="mapa-zoom" role="group" aria-label="Zoom">
        <button type="button" aria-label="Aproximar" onClick={() => zoomEm(tam.w / 2, tam.h / 2, 1.6, true)}>+</button>
        <button type="button" aria-label="Afastar" onClick={() => zoomEm(tam.w / 2, tam.h / 2, 1 / 1.6, true)}>−</button>
        <button type="button" aria-label="Ver tudo" onClick={() => enquadrar(caixaDe(destaque), true)}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
        </button>
        {destaque ? (
          <button type="button" aria-pressed={soRegiao} aria-label={soRegiao ? 'Mostrar o mapa inteiro' : 'Mostrar só a região escolhida'} title={soRegiao ? 'Mostrar o mapa inteiro' : 'Mostrar só a região escolhida'} onClick={() => setSoRegiao((x) => !x)}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden><path d="M4 1v11h11M1 4h11v11" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
          </button>
        ) : null}
        {linhas ? (
          <button type="button" aria-pressed={semDivisas} aria-label={semDivisas ? 'Mostrar as divisas' : 'Esconder as divisas'} title={semDivisas ? 'Mostrar as divisas (linhas entre estados e regiões)' : 'Esconder as divisas (linhas entre estados e regiões)'} onClick={alternarDivisas}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
              <path d="M1.5 5.5h13M1.5 10.5h13M5.5 1.5v13M10.5 1.5v13" fill="none" stroke="currentColor" strokeWidth={semDivisas ? 0.8 : 1.6} />
              {semDivisas ? null : <path d="M2 14 14 2" fill="none" stroke="currentColor" strokeWidth="1.6" />}
            </svg>
          </button>
        ) : null}
        <button type="button" aria-label="Linhas e ilhas" title="Espessura das linhas e ilhas distantes" aria-haspopup="dialog" aria-expanded={menuAjustes} onClick={() => { setMenuBaixar(false); setMenuAjustes((v) => !v); }}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden><path d="M2 4h12M2 8h12M2 12h12" fill="none" stroke="currentColor" strokeWidth="0.6" /><path d="M2 8h12" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12.5" cy="12.5" r="1.6" fill="currentColor" /></svg>
        </button>
        <button type="button" aria-label="Baixar o mapa" title="Baixar o mapa (SVG ou PNG) ou os resultados (planilha)" aria-haspopup="menu" aria-expanded={menuBaixar} onClick={() => { setMenuAjustes(false); setMenuBaixar((v) => !v); }}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden><path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M2.5 13.5h11" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
        </button>
      </div>
      {menuAjustes ? (
        <div className="mapa-baixar mapa-ajustes" role="dialog" aria-label="Linhas e ilhas">
          <label className="ajuste-traco">
            <strong>Espessura das linhas (px)</strong>
            <span className="ajuste-linha">
              <input type="number" min={0} max={3} step={fino ? 0.01 : 0.05} value={tracoUsuario ?? tracoAreaPx}
                onChange={(e) => { const v = parseFloat(e.target.value.replace(',', '.')); if (Number.isFinite(v) && v >= 0) mudarTraco(Math.min(3, v)); }} />
              <button type="button" onClick={() => mudarTraco(null)} disabled={tracoUsuario === null}>Padrão ({String(tracoAreaPx).replace('.', ',')} px)</button>
            </span>
            <span className="ajuste-dica">{fino ? 'Vale para os mapas por local de votação e seção.' : 'Vale para os mapas por município, estado e região.'}</span>
          </label>
          <fieldset className="ajuste-ilhas" disabled={!temIlhas && modoIlhas !== 'real'}>
            <legend><strong>Ilhas distantes</strong></legend>
            {([['aproximar', 'Aproximar', 'a ilha com resultado próprio vem para perto, em cima do mapa; pedaços distantes de outra área somem'], ['ocultar', 'Ocultar', 'todas as partes distantes somem'], ['real', 'Posição real', 'como na malha original']] as const).map(([v, r, d]) => (
              <label key={v}><input type="radio" name="ilhas" checked={modoIlhas === v} onChange={() => mudarIlhas(v)} /><span><b>{r}</b> {d}</span></label>
            ))}
            {!temIlhas ? <span className="ajuste-dica">Este mapa não tem ilhas distantes.</span> : null}
          </fieldset>
        </div>
      ) : null}
      {menuBaixar ? (
        <div className="mapa-baixar" role="menu" aria-label="Baixar o mapa">
          <button type="button" role="menuitem" onClick={() => baixar('svg')}><strong>SVG</strong><span>vetor, para editar</span></button>
          <button type="button" role="menuitem" onClick={() => baixar('png')}><strong>PNG</strong><span>imagem, {LARGURA_ARQUIVO * ESCALA_PNG} px</span></button>
          {selecionados && selecionados.length > 1 ? (
            <>
              <button type="button" role="menuitem" onClick={() => baixar('svg', true)}><strong>Só a seleção (SVG)</strong><span>as {selecionados.length} áreas selecionadas, sem o resto do mapa</span></button>
              <button type="button" role="menuitem" onClick={() => baixar('png', true)}><strong>Só a seleção (PNG)</strong><span>as {selecionados.length} áreas selecionadas, sem o resto do mapa</span></button>
            </>
          ) : null}
          {aoSlide ? (
            <button type="button" role="menuitem" onClick={() => { setMenuBaixar(false); aoSlide(montarSvg()); }}><strong>Slide</strong><span>apresentação 1920 × 1080, com o mapa no meio</span></button>
          ) : null}
          {aoSlide ? (
            <button type="button" role="menuitem" onClick={() => { setMenuBaixar(false); const m = montarSvg(); if (m) { guardarMapaMenor({ ...m, rotulo: nomeArquivo }); setAviso('Mapa guardado: abra o slide de outro nível que ele aparece pequeno ao lado'); } }}><strong>Guardar como mapa menor</strong><span>para o slide: o mapa grande fica com o nível que estiver na tela</span></button>
          ) : null}
          {aoWiki ? (
            <button type="button" role="menuitem" onClick={() => { setMenuBaixar(false); const m = montarSvg(); if (m) aoWiki(m); }}><strong>Mapa para a Wikipédia</strong><span>o estado com as maiores cidades em detalhe</span></button>
          ) : null}
          {aoExportar ? (
            <button type="button" role="menuitem" onClick={() => { setMenuBaixar(false); aoExportar(); }}><strong>Planilha (CSV)</strong><span>resultados por unidade e candidato</span></button>
          ) : null}
        </div>
      ) : null}

      {aviso ? <div className="mapa-aviso" role="status">{aviso}</div> : null}
      {dica ? (
        <div className="dica-mapa" style={{ left: dica.x, top: dica.y }} role="status">
          <strong>{dica.titulo}</strong>
          <span>{dica.linha}</span>
        </div>
      ) : null}
    </div>
  );
}

export default memo(Mapa);
