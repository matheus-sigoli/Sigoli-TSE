'use client';
/** Slide eleitoral 1920 × 1080 (ADR 0067): os dois primeiros em destaque nos lados, o mapa da tela no meio e até três
 * concorrentes embaixo. Fundo em degradê com as cores dos dois primeiros (fortes nos lados, fracas no meio); atrás da foto,
 * um quadro na cor do partido. As fotos não saem do site: quem monta o slide escolhe a imagem no próprio computador. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Montserrat, DM_Sans } from 'next/font/google';

const montserrat = Montserrat({ subsets: ['latin'], weight: ['400', '700', '800', '900'], display: 'swap' });
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['300', '400', '700'], style: ['normal', 'italic'], display: 'swap' });

export interface CandidatoSlide {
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
}
type MapaSvg = { svg: string; w: number; h: number } | null;

const W = 1920, H = 1080;
const FOTO = { w: 470, h: 556, y: 188, r: 30 };
const COL = [73 + FOTO.w / 2, W - 73 - FOTO.w / 2];
const PEQ = { cy: 912, d: 136, anel: 7, gap: 256 };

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
export const pastaLogo = (s: string) => s.replace(/[<>:"/\\|?*]/g, '-').trim().replace(/\.+$/, '');

export default function GeradorSlide({ dados, mapa, aoFechar }: { dados: DadosSlide; mapa: MapaSvg; aoFechar: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [ano, setAno] = useState(dados.ano);
  const [turno, setTurno] = useState(dados.turno);
  const [local, setLocal] = useState(dados.local);
  const [tipo, setTipo] = useState(dados.tipo);
  const [titular, setTitular] = useState('');
  const [comMapa, setComMapa] = useState(!!mapa);
  const [nPeq, setNPeq] = useState(Math.min(3, Math.max(0, dados.cands.length - 2)));
  const [fotos, setFotos] = useState<Record<string, HTMLImageElement>>({});
  const [imgMapa, setImgMapa] = useState<HTMLImageElement | null>(null);
  const [fontes, setFontes] = useState(false);
  // logos dos partidos (ADR 0068, 0072)
  const [logos, setLogos] = useState<Record<string, HTMLImageElement>>({});
  useEffect(() => {
    let vivo = true;
    if (!dados.pais) return;
    fetch('/logos/manifest.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then(async (m: Record<string, Record<string, [number, number | null, string][]>>) => {
      const doPais = m[dados.pais!] ?? {};
      const ano = parseInt(dados.ano, 10) || 9999;
      const r: Record<string, HTMLImageElement> = {};
      // logo do período da eleição: «1982-1992» vale de 1982 a 1992; sem anos vale sempre; se cair num buraco entre
      // períodos (eleição de 1988 e logos de 1982-1986 e 1990-1992), vale a mais próxima até 2 anos de distância
      const escolher = (ls: [number, number | null, string][]) => {
        const ok = ls.filter(([de, ate]) => de <= ano && (ate === null || ano <= ate));
        if (ok.length) return ok[ok.length - 1][2];
        const dist = (de: number, ate: number | null) => (ano < de ? de - ano : ate !== null && ano > ate ? ano - ate : 0);
        const perto = ls.map((e) => [dist(e[0], e[1]), e] as const).filter(([d]) => d <= 2).sort((x, y) => x[0] - y[0])[0];
        return perto?.[1][2];
      };
      await Promise.all(dados.cands.map(async (c) => {
        const k = c.logo;
        if (!k || r[k]) return;
        const ls = doPais[k] ?? doPais[pastaLogo(c.partido ?? '')] ?? [];
        const a = escolher(ls);
        if (!a) return;
        const im = await carregarImagem(`/logos/${dados.pais}/${encodeURIComponent(a)}`);
        if (im) r[k] = im;
      }));
      if (vivo) setLogos(r);
    });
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
  const [edit, setEdit] = useState<Record<number, { nome?: string; vice?: string }>>({});
  const cands = useMemo(() => dados.cands.map((c, i) => ({ ...c, nome: edit[i]?.nome ?? c.nome, vice: edit[i]?.vice ?? c.vice })), [dados.cands, edit]);
  const grandes = cands.slice(0, 2);
  const pequenos = cands.slice(2, 2 + nPeq);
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
    // ---- fundo: as cores dos dois primeiros, fortes nos lados e fracas no meio
    const c1 = grandes[0]?.cor ?? '#555555', c2 = grandes[1]?.cor ?? c1;
    g.fillStyle = '#1b1c1f'; g.fillRect(0, 0, W, H);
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

    // ---- marca d'água: «SIGOLI» desfocado, no fundo, logo abaixo do ano
    g.save(); g.filter = 'blur(7px)'; g.globalAlpha = 0.09; g.fillStyle = '#ffffff'; g.textAlign = 'center';
    g.font = fonte(900, 250, fM); g.letterSpacing = '24px';
    g.fillText('SIGOLI', W / 2 + 12, 400);
    g.restore(); g.letterSpacing = '0px';

    // ---- topo
    texto(ano, W / 2, 84, { peso: 900, px: 96, fam: fM, al: 'center', max: 560, sombra: true });
    texto(turno, W / 2, 116, { peso: 300, px: 30, fam: fD, al: 'center', cor: '#e4e4e4', max: 560 });
    texto(local.toUpperCase(), W - 30, 74, { peso: 900, px: 48, fam: fM, al: 'right', max: 600, sombra: true });
    texto(tipo, W - 30, 104, { peso: 400, px: 24, fam: fD, al: 'right', cor: '#eaeaea', max: 600 });
    if (titular.trim()) {
      const ft = fotos.titular, d = 92, x = 20, y = 20;
      g.save(); g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2); g.clip();
      g.fillStyle = '#d9d9d9'; g.fillRect(x, y, d, d);
      if (ft) { const s = Math.max(d / ft.width, d / ft.height); g.drawImage(ft, x + (d - ft.width * s) / 2, y, ft.width * s, ft.height * s); }
      g.restore();
      texto('Titular', x + d + 14, 58, { peso: 400, px: 21, fam: fD, cor: '#eaeaea' });
      texto(titular.toUpperCase(), x + d + 14, 90, { peso: 800, px: 27, fam: fM, max: 420 });
    }

    // ---- mapa no meio
    if (comMapa && imgMapa) {
      const area = { x: 590, y: 140, w: W - 1180, h: (pequenos.length ? 690 : 900) };
      const s = Math.min(area.w / imgMapa.width, area.h / imgMapa.height);
      const dw = imgMapa.width * s, dh = imgMapa.height * s;
      g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 24;
      g.drawImage(imgMapa, area.x + (area.w - dw) / 2, area.y + (area.h - dh) / 2, dw, dh);
      g.restore();
    }

    // ---- os dois primeiros
    grandes.forEach((cand, i) => {
      const cx = COL[i], x = cx - FOTO.w / 2, ft = fotos[`c${i}`];
      // quadro na cor do partido, atrás da foto
      const q = g.createLinearGradient(0, FOTO.y, 0, FOTO.y + FOTO.h);
      q.addColorStop(0, cand.cor); q.addColorStop(1, escurecer(cand.cor, 0.45));
      g.save(); g.beginPath(); g.roundRect(x, FOTO.y, FOTO.w, FOTO.h, FOTO.r); g.fillStyle = q; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 30; g.fill(); g.restore();
      g.save(); g.beginPath(); g.roundRect(x, FOTO.y, FOTO.w, FOTO.h, FOTO.r); g.clip();
      if (ft) { const s = Math.max(FOTO.w / ft.width, FOTO.h / ft.height); g.drawImage(ft, x + (FOTO.w - ft.width * s) / 2, FOTO.y + FOTO.h - ft.height * s, ft.width * s, ft.height * s); }
      else silhueta(g, cx, FOTO.y + FOTO.h, FOTO.w * 0.78);
      g.restore();
      // selo: eleito, 2º turno ou fora
      const sx = i === 0 ? x + FOTO.w : x, sy = FOTO.y + 12;
      const corSelo = cand.eleito ? COR_ELEITO : cand.segundoTurno ? COR_2T : definitivo ? COR_FORA : null;
      if (cand.eleito) selo(g, sx, sy, COR_ELEITO, '✓', fM);
      else if (cand.segundoTurno) selo(g, sx, sy, COR_2T, '2T', fM);
      else if (definitivo) selo(g, sx, sy, COR_FORA, '✕', fM);
      // partido: círculo com a sigla, embaixo da foto
      circuloPartido(g, cx, FOTO.y + FOTO.h - 8, 68, cand.cor, cand.partido, fM, cand.logo ? logos[cand.logo] : undefined);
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
      g.save(); g.beginPath(); g.arc(cx, PEQ.cy, r, 0, Math.PI * 2); g.fillStyle = cand.cor; g.fill(); g.clip();
      if (ft) { const s = Math.max(PEQ.d / ft.width, PEQ.d / ft.height); g.drawImage(ft, cx - ft.width * s / 2, PEQ.cy + r - ft.height * s, ft.width * s, ft.height * s); }
      else silhueta(g, cx, PEQ.cy + r, PEQ.d * 0.8);
      g.restore();
      g.beginPath(); g.arc(cx, PEQ.cy, r - PEQ.anel / 2, 0, Math.PI * 2); g.strokeStyle = cand.cor; g.lineWidth = PEQ.anel; g.stroke();
      circuloPartido(g, cx + r * 0.72, PEQ.cy + r * 0.72, 40, cand.cor, cand.partido, fM, cand.logo ? logos[cand.logo] : undefined);
      texto(cand.nome.toUpperCase(), cx, 1010, { peso: 800, px: 20, fam: fM, al: 'center', max: PEQ.gap - 16 });
      texto(fmtPct(cand.pct), cx, 1046, { peso: 900, px: 36, fam: fM, al: 'center', max: PEQ.gap - 16 });
      texto(`${fmtVotos(cand.votos)} votos`, cx, 1066, { peso: 400, px: 13, fam: fD, al: 'center', cor: '#e0e0e0', max: PEQ.gap - 16 });
    });
  }, [ano, turno, local, tipo, titular, comMapa, imgMapa, grandes, pequenos, fotos, logos, definitivo, fM, fD]);

  useEffect(() => { if (fontes) desenhar(); }, [fontes, desenhar]);

  const escolherFoto = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    carregarImagem(url).then((im) => { if (im) setFotos((x) => ({ ...x, [k]: im })); });
  };
  const baixar = () => cv.current?.toBlob((b) => {
    if (!b) return;
    const url = URL.createObjectURL(b);
    const a = document.createElement('a');
    a.href = url; a.download = `${dados.arquivo}-slide.png`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');

  const comFoto = useMemo(() => cands.slice(0, 2 + nPeq), [cands, nPeq]);
  return (
    <div className="slide-fundo" onPointerDown={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
      <div className="slide-janela" role="dialog" aria-modal="true" aria-label="Slide eleitoral">
        <header className="slide-topo">
          <h2>Slide eleitoral</h2>
          <button type="button" className="slide-fechar" onClick={aoFechar} aria-label="Fechar">×</button>
        </header>
        <div className="slide-corpo">
          <div className="slide-previa"><canvas ref={cv} width={W} height={H} aria-label="Prévia do slide" /></div>
          <div className="slide-campos">
            <label>Ano<input value={ano} onChange={(e) => setAno(e.target.value)} /></label>
            <label>Turno<input value={turno} onChange={(e) => setTurno(e.target.value)} /></label>
            <label>Local<input value={local} onChange={(e) => setLocal(e.target.value)} /></label>
            <label>Eleição<input value={tipo} onChange={(e) => setTipo(e.target.value)} /></label>
            <label>Titular (opcional)<input value={titular} onChange={(e) => setTitular(e.target.value)} placeholder="Ex.: Fulano (PX)" /></label>
            {titular.trim() ? <label className="slide-foto">Foto do titular<input type="file" accept="image/*" onChange={escolherFoto('titular')} /></label> : null}
            <label className="slide-check"><input type="checkbox" checked={comMapa} disabled={!mapa} onChange={(e) => setComMapa(e.target.checked)} /> Mapa no meio</label>
            <label>Concorrentes embaixo
              <select value={nPeq} onChange={(e) => setNPeq(Number(e.target.value))}>
                {[0, 1, 2, 3].filter((n) => n <= Math.max(0, cands.length - 2)).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <fieldset>
              <legend>Candidatos: nome, linha de baixo e foto (opcional, fica só no seu navegador)</legend>
              {comFoto.map((c, i) => (
                <div key={i} className="slide-cand">
                  <label className="slide-foto"><span><i style={{ background: c.cor }} />{dados.cands[i].nome}</span>
                    <input type="text" aria-label="Nome no slide" value={c.nome} onChange={(e) => setEdit((x) => ({ ...x, [i]: { ...x[i], nome: e.target.value } }))} /></label>
                  {i < 2 ? <input type="text" aria-label="Linha abaixo do nome" placeholder="Linha abaixo do nome (vice, partido)" value={c.vice ?? ''} onChange={(e) => setEdit((x) => ({ ...x, [i]: { ...x[i], vice: e.target.value } }))} /> : null}
                  <input type="file" accept="image/*" aria-label="Foto" onChange={escolherFoto(`c${i}`)} />
                </div>
              ))}
              <p className="slide-dica">Sem foto, o quadro fica na cor do partido com uma silhueta. Uma foto em PNG sem fundo deixa a cor do partido aparecer atrás.</p>
            </fieldset>
            <button type="button" className="slide-baixar" onClick={baixar}>Baixar PNG (1920 × 1080)</button>
          </div>
        </div>
      </div>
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
function circuloPartido(g: CanvasRenderingContext2D, cx: number, cy: number, d: number, cor: string, sigla: string, fam: string, logo?: HTMLImageElement) {
  if (logo) {
    // logo no círculo branco, inteira (contain), com a borda branca
    g.save(); g.beginPath(); g.arc(cx, cy, d / 2, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); g.clip();
    const s = Math.min((d * 0.86) / logo.width, (d * 0.86) / logo.height);
    g.drawImage(logo, cx - (logo.width * s) / 2, cy - (logo.height * s) / 2, logo.width * s, logo.height * s);
    g.restore();
    g.beginPath(); g.arc(cx, cy, d / 2, 0, Math.PI * 2); g.lineWidth = Math.max(3, d / 16); g.strokeStyle = '#fff'; g.stroke();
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
