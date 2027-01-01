'use client';
/** Criador de diagrama de parlamento (ADR 0146): o usuário declara os grupos (partido ou candidato, detalhe como vice,
 * cadeiras ou votos, cor) e os votos não dados (abstenções, nulos, ausências); sai o hemiciclo em SVG e em PNG
 * 1920 × 1080 para slide. As eleições indiretas da ditadura (lib/colegio.json) entram como ponto de partida. */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { arco } from '@/lib/arco';
import COLEGIO from '@/lib/colegio.json';
import { cor as corPartido } from './ColegioEleitoral';
import { DITADURA, paletaDoPartido } from '@/lib/cores';
import paleta from '@config/paleta-partidos.json';

const TONS = ['10', '20', '30', '40', '50', '60', '70', '80', '90', '100'] as const;
const PARTIDOS = ['ARENA', 'MDB', ...(paleta.partidos as { sigla: string }[]).map((p) => p.sigla)];
const faixasDe = (partido: string) => (partido === 'ARENA' ? DITADURA.ARENA[0] : partido === 'MDB' ? DITADURA.MDB66[0] : paletaDoPartido(partido).principal) as Record<string, string>;

interface Grupo { nome: string; detalhe: string; n: number; cor: string; /** partido da paleta e o tom (10–100), como no seletor de cor dos mapas */ partido?: string; tom?: string; /** bloco de governo, oposição ou independente (ADR 0148) */ bloco?: Bloco }
type Bloco = 'governo' | 'independente' | 'oposicao';
const BLOCOS: [Bloco, string][] = [['governo', 'Governo'], ['independente', 'Independentes'], ['oposicao', 'Oposição']];
const HEX = /^#[0-9a-f]{6}$/i;
/** com os blocos ligados: um grupo por bloco (governo à esquerda, independentes no meio, oposição à direita), com a cor
 * escolhida ou a do partido mais votado do bloco (independentes: cinza); quem está fora de bloco segue sozinho, no fim */
function juntarBlocos(gs: Grupo[], cores: Record<Bloco, string>): Grupo[] {
  const fora = gs.filter((g) => !g.bloco);
  const blocos = BLOCOS.flatMap(([b, nome]) => {
    const ms = gs.filter((g) => g.bloco === b);
    if (!ms.length) return [];
    const maior = ms.reduce((a, x) => (x.n > a.n ? x : a));
    const cor = HEX.test(cores[b]) ? cores[b] : b === 'independente' ? '#9e9e9e' : maior.cor;
    return [{ nome, detalhe: ms.map((m) => m.partido || m.nome).join(', '), n: ms.reduce((t, m) => t + m.n, 0), cor }];
  });
  return [...blocos, ...fora];
}
interface Estilo { legenda: boolean; transparente: boolean; texto: '#000000' | '#ffffff'; pct: boolean }
type Pres = { ano: number; data: string; orgao: string; cands: { nome: string; partido: string; votos: number; vice?: string }[]; abstencoes?: number; ausencias?: number; brancos?: number; abstencoesAusencias?: number };
const C = COLEGIO as { presidente: Pres[]; senadores1978: { partido: string }[] };
const NAO = [['brancos', 'Em branco', '#e8e8e8'], ['abstencoes', 'Abstenções', '#9e9e9e'], ['abstencoesAusencias', 'Abstenções e ausências', '#b8b8b8'], ['ausencias', 'Ausências', '#cfcfcf']] as const;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function doColegio(ano: number): { titulo: string; subtitulo: string; grupos: Grupo[] } {
  if (ano === -1978) {
    const por = new Map<string, number>();
    for (const s of C.senadores1978) por.set(s.partido, (por.get(s.partido) ?? 0) + 1);
    return { titulo: 'Senadores biônicos (1978)', subtitulo: 'Um por estado, eleito pelo colégio eleitoral estadual', grupos: [...por].map(([p, n]) => ({ nome: p, detalhe: '', n, cor: corPartido(p, 1978), partido: p })) };
  }
  const e = C.presidente.find((p) => p.ano === ano)!;
  const vistos = new Map<string, number>();
  return {
    titulo: `Eleição presidencial indireta de ${ano}`,
    subtitulo: `${e.orgao}, ${e.data}`,
    grupos: [
      ...e.cands.map((c) => { const o = vistos.get(c.partido) ?? 0; vistos.set(c.partido, o + 1); return { nome: `${c.nome}${c.partido ? ` (${c.partido})` : ''}`, detalhe: c.vice ? `Vice: ${c.vice}` : '', n: c.votos, cor: corPartido(c.partido, ano, o), partido: c.partido || undefined }; }),
      ...NAO.filter(([k]) => e[k]).map(([k, nome, cor]) => ({ nome, detalhe: '', n: e[k]!, cor })),
    ],
  };
}

/** o SVG inteiro (título, hemiciclo, total e legenda) num quadro 1920 × 1080: o mesmo para baixar e para o PNG */
function montarSvg(titulo: string, subtitulo: string, grupos: Grupo[], e: Estilo) {
  const W = 1920, H = 1080, cad = arco(grupos.map((g) => Math.max(0, Math.round(g.n))));
  const total = grupos.reduce((a, g) => a + Math.max(0, Math.round(g.n)), 0);
  // sem legenda o hemiciclo vai para o meio
  const s = e.legenda ? 620 : 800, ox = e.legenda ? 60 : (W - 2 * s) / 2, oy = e.legenda ? 260 : 200; // quadro 2 × 1 escalado
  // fundo transparente (PNG/SVG sem fundo) ou branco/escuro conforme a cor do texto
  const p: string[] = [e.transparente ? '' : `<rect width="${W}" height="${H}" fill="${e.texto === '#000000' ? '#fff' : '#1b1d22'}"/>`,
    `<text x="${W / 2}" y="90" text-anchor="middle" font-size="56" font-weight="800">${esc(titulo)}</text>`,
    subtitulo ? `<text x="${W / 2}" y="140" text-anchor="middle" font-size="30" opacity=".75">${esc(subtitulo)}</text>` : ''];
  for (const c of cad) p.push(`<circle cx="${(ox + c.x * s).toFixed(1)}" cy="${(oy + c.y * s).toFixed(1)}" r="${(c.r * s).toFixed(1)}" fill="${grupos[c.grupo]?.cor ?? '#888'}"/>`);
  p.push(`<text x="${ox + s}" y="${oy + s - 10}" text-anchor="middle" font-size="96" font-weight="800">${total.toLocaleString('pt-BR')}</text>`);
  // legenda à direita, uma linha por grupo (com o detalhe embaixo)
  let y = e.legenda ? 240 : Infinity;
  const passo = Math.min(92, 800 / Math.max(1, grupos.length));
  const lx = ox + 2 * s + 40;
  for (const g of e.legenda ? grupos : []) {
    const n = Math.max(0, Math.round(g.n));
    p.push(`<circle cx="${lx + 14}" cy="${y - 12}" r="14" fill="${g.cor}"/>`, `<text x="${lx + 40}" y="${y}" font-size="30" font-weight="700">${esc(g.nome)}</text>`,
      `<text x="${lx + 40}" y="${y + 36}" font-size="28">${n.toLocaleString('pt-BR')}${e.pct && total ? ` · ${((100 * n) / total).toFixed(1).replace('.', ',')}%` : ''}${g.detalhe ? ` · ${esc(g.detalhe)}` : ''}</text>`);
    y += passo;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Inter, Arial, sans-serif" fill="${e.texto}">${p.join('')}</svg>`;
}

function baixar(nome: string, blob: Blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function CriadorDiagrama() {
  const [titulo, setTitulo] = useState('Eleição presidencial indireta de 1985');
  const [subtitulo, setSubtitulo] = useState('');
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [porBloco, setPorBloco] = useState(false);
  const [coresBloco, setCoresBloco] = useState<Record<Bloco, string>>({ governo: '', independente: '', oposicao: '' });
  const [estilo, setEstilo] = useState<Estilo>({ legenda: true, transparente: true, texto: '#000000', pct: true });
  const mudarEstilo = (m: Partial<Estilo>) => setEstilo((x) => ({ ...x, ...m }));
  const carregar = (ano: number) => { const d = doColegio(ano); setTitulo(d.titulo); setSubtitulo(d.subtitulo); setGrupos(d.grupos); };
  // as cores dependem das escolhas do usuário guardadas no navegador: carrega depois de montar
  useEffect(() => { const a = Number(new URLSearchParams(location.search).get('ano')); carregar(C.presidente.some((p) => p.ano === a) ? a : 1985); }, []);
  const svg = useMemo(() => montarSvg(titulo, subtitulo, porBloco ? juntarBlocos(grupos, coresBloco) : grupos, estilo), [titulo, subtitulo, grupos, estilo, porBloco, coresBloco]);
  const mudar = (i: number, m: Partial<Grupo>) => setGrupos((gs) => gs.map((g, k) => (k === i ? { ...g, ...m } : g)));
  const nomeArq = titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'diagrama';
  const png = () => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = 1920; c.height = 1080;
      c.getContext('2d')!.drawImage(img, 0, 0);
      c.toBlob((b) => b && baixar(`${nomeArq}.png`, b), 'image/png');
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };

  return (
    <main className="colegio">
      <p className="colegio-volta"><Link href="/">← Sigoli.TSE</Link></p>
      <h1>Diagrama de parlamento</h1>
      <p className="colegio-lead">Declare os partidos ou candidatos, as cadeiras (ou os votos) e os votos não dados; o hemiciclo sai em SVG e em PNG para slide. Comece de uma eleição indireta da ditadura ou do zero.</p>
      <div className="colegio-anos" role="group" aria-label="Começar de">
        {C.presidente.map((p) => <button key={p.ano} type="button" onClick={() => carregar(p.ano)}>{p.ano}</button>)}
        <button type="button" onClick={() => carregar(-1978)}>Senado biônico 1978</button>
        <button type="button" onClick={() => { setTitulo('Meu parlamento'); setSubtitulo(''); setGrupos([{ nome: 'Partido A', detalhe: '', n: 10, cor: faixasDe('PT')['50'], partido: 'PT', tom: '50' }]); }}>Do zero</button>
      </div>
      <div className="diagrama-campos">
        <label>Título<input value={titulo} onChange={(e) => setTitulo(e.target.value)} /></label>
        <label>Subtítulo<input value={subtitulo} onChange={(e) => setSubtitulo(e.target.value)} /></label>
      </div>
      <table className="colegio-tabela diagrama-grupos">
        <thead><tr><th>Cor</th><th>Partido e tom</th><th>Nome na legenda</th><th>Detalhe (vice, coligação…)</th><th>Cadeiras / votos</th><th>Bloco</th><th /></tr></thead>
        <tbody>
          {grupos.map((g, i) => (
            <tr key={i}>
              <td className="diagrama-cor">
                <input type="color" aria-label={`Cor de ${g.nome}`} value={g.cor} onChange={(e) => mudar(i, { cor: e.target.value })} />
                <input aria-label={`Código da cor de ${g.nome}`} defaultValue={g.cor} key={g.cor} size={8} onBlur={(e) => { const v = e.target.value.trim(); if (HEX.test(v)) mudar(i, { cor: v.toLowerCase() }); }} />
              </td>
              <td className="diagrama-partido">
                <input list="diagrama-partidos" aria-label="Partido" placeholder="partido" value={g.partido ?? ''} onChange={(e) => { const sg = e.target.value; mudar(i, PARTIDOS.includes(sg) ? { partido: sg, cor: faixasDe(sg)[g.tom ?? '50'] } : { partido: sg }); }} />
                {g.partido && PARTIDOS.includes(g.partido) ? (
                  <select aria-label="Tom" value={g.tom ?? '50'} onChange={(e) => mudar(i, { tom: e.target.value, cor: faixasDe(g.partido!)[e.target.value] })}>
                    {TONS.map((t) => <option key={t} value={t} style={{ background: faixasDe(g.partido!)[t] }}>{t}%</option>)}
                  </select>
                ) : null}
              </td>
              <td><input aria-label="Nome" value={g.nome} onChange={(e) => mudar(i, { nome: e.target.value })} /></td>
              <td><input aria-label="Detalhe" value={g.detalhe} onChange={(e) => mudar(i, { detalhe: e.target.value })} /></td>
              <td><input type="number" min={0} aria-label="Cadeiras ou votos" value={g.n} onChange={(e) => mudar(i, { n: Number(e.target.value) || 0 })} /></td>
              <td><select aria-label="Bloco" value={g.bloco ?? ''} onChange={(e) => mudar(i, { bloco: (e.target.value || undefined) as Bloco | undefined })}><option value="">—</option>{BLOCOS.map(([b, n]) => <option key={b} value={b}>{n}</option>)}</select></td>
              <td><button type="button" aria-label={`Tirar ${g.nome}`} onClick={() => setGrupos((gs) => gs.filter((_, k) => k !== i))}>×</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="diagrama-acoes">
        <button type="button" onClick={() => setGrupos((gs) => [...gs, { nome: 'Novo partido', detalhe: '', n: 1, cor: '#888888' }])}>+ Partido ou candidato</button>
        <button type="button" onClick={() => setGrupos((gs) => [...gs, { nome: 'Abstenções', detalhe: '', n: 1, cor: '#9e9e9e' }])}>+ Abstenções/nulos</button>
        <label><input type="checkbox" checked={estilo.legenda} onChange={(e) => mudarEstilo({ legenda: e.target.checked })} /> Legenda</label>
        <label><input type="checkbox" checked={estilo.pct} onChange={(e) => mudarEstilo({ pct: e.target.checked })} /> Mostrar %</label>
        <label><input type="checkbox" checked={estilo.transparente} onChange={(e) => mudarEstilo({ transparente: e.target.checked })} /> Sem fundo</label>
        <label>Texto <select value={estilo.texto} onChange={(e) => mudarEstilo({ texto: e.target.value as Estilo['texto'] })}><option value="#000000">preto</option><option value="#ffffff">branco</option></select></label>
      </p>
      <fieldset className="diagrama-blocos">
        <legend><label><input type="checkbox" checked={porBloco} onChange={(e) => setPorBloco(e.target.checked)} /> Juntar em blocos de governo, independentes e oposição</label></legend>
        {porBloco ? BLOCOS.map(([b, nome]) => (
          <label key={b}>{nome}: cor <input placeholder={b === 'independente' ? '#9e9e9e' : 'do partido mais votado'} value={coresBloco[b]} size={18} onChange={(e) => setCoresBloco((c) => ({ ...c, [b]: e.target.value.trim() }))} /></label>
        )) : <span>Marque o bloco de cada partido na tabela; a cor do bloco é a do partido mais votado dele, ou o código que você puser.</span>}
      </fieldset>
      <datalist id="diagrama-partidos">{PARTIDOS.map((p) => <option key={p} value={p} />)}</datalist>
      {/* eslint-disable-next-line react/no-danger -- SVG montado aqui mesmo, com os textos escapados */}
      <div className={`diagrama-previa${estilo.texto === '#ffffff' ? ' escuro' : ''}`} dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="diagrama-acoes">
        <button type="button" onClick={() => baixar(`${nomeArq}.svg`, new Blob([svg], { type: 'image/svg+xml' }))}>Baixar SVG</button>
        <button type="button" onClick={png}>Baixar PNG (slide)</button>
      </p>
    </main>
  );
}
