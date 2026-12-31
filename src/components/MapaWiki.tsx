'use client';
/**
 * Mapa para a Wikipédia (ADR 0106): o estado por município com as maiores cidades em detalhe (locais de votação,
 * bairros ou zonas, o mais fino que houver), em SVG ou PNG.
 */
import { useEffect, useMemo, useState } from 'react';
import { montarCidade, montarMapaWiki, NOME_NIVEL, type CidadeWiki, type InfoboxImagem } from '@/lib/mapaWiki';
import type { CargoSlug, Turno } from '@/lib/dominio';

export interface CandidataWiki { ibge: string; nome: string; eleitorado: number; cor: string; contorno?: GeoJSON.Feature }

interface Props {
  ano: number; cargo: CargoSlug; turno: Turno; uf: string; daltonico: boolean;
  estado: { svg: string; w: number; h: number };
  cidades: CandidataWiki[];
  totalCores?: { c: number[]; p: number[]; pintam?: { c: number[]; p: number[] } };
  nomeArquivo: string;
  /** legenda em wikicódigo (ADR 0117) */
  legenda?: string;
  aoFechar: () => void;
  /** abre o gerador de slide com este mapa (ADR 0134) */
  aoSlide?: (mapa: { svg: string; w: number; h: number }) => void;
  /** o quadro de quem venceu onde, desenhado na imagem (ADR 0141) */
  infobox?: InfoboxImagem | null;
  /** dados para o código {{Info/Eleição…}} da Wikipédia (ADR 0141) */
  dadosInfobox?: DadosInfobox | null;
  /** «município» ou «local de votação»: o que o mapa do estado pinta */
  unidade?: string;
}

export interface DadosInfobox {
  modelo: string; nome: string; local: string; preposicao: string; cargo: string; data: string;
  anterior?: { nome: string; ano: number }; proxima?: { nome: string; ano: number };
  cands: { nome: string; partido: string; cor: string; vice?: string; votos: number; pct: number }[];
  titular?: { nome: string; partido?: string }; eleito?: { nome: string; partido: string };
}
const fmtN = (n: number) => Math.round(n).toLocaleString('pt-BR');
const fmtP = (x: number) => `${(x * 100).toFixed(2).replace('.', ',')}%`;
/** o wikicódigo da infobox, no formato de {{Info/Eleição municipal brasileira}} (Candidato1, Partido1_cor…) */
export function codigoInfobox(d: DadosInfobox, mapa: string, legenda: string): string {
  const a: [string, string][] = [['nome', d.nome], ['local', d.local], ['local_preposição', d.preposicao], ['cargo', d.cargo], ['ongoing', 'no']];
  if (d.anterior) a.push(['anterior', d.anterior.nome], ['anterior_ano', String(d.anterior.ano)]);
  if (d.proxima) a.push(['próxima', d.proxima.nome], ['próxima_ano', String(d.proxima.ano)]);
  if (d.data) a.push(['data', d.data]);
  d.cands.forEach((c, i) => {
    const n = i + 1;
    a.push([`Candidato${n}`, c.nome], [`Partido${n}_cor`, c.cor], [`Partido${n}`, c.partido], [`Partido${n}_sigla`, c.partido]);
    if (c.vice) a.push([`candidato_vice${n}`, c.vice]);
    a.push([`votos${n}`, fmtN(c.votos)], [`porcentagem${n}`, fmtP(c.pct)]);
  });
  a.push(['mapa_imagem', mapa], ['mapa_tamanho', '300px'], ['mapa_legenda', legenda.replace(/\n/g, '<br/>')]);
  if (d.titular) a.push(['titular', d.titular.nome], ['titular_partido', d.titular.partido ?? '']);
  if (d.eleito) a.push(['eleito', d.eleito.nome], ['eleito_partido', d.eleito.partido]);
  const w = Math.max(...a.map(([k]) => k.length));
  return `{{${d.modelo}\n${a.filter(([, v]) => v !== '').map(([k, v]) => `|${k.padEnd(w, ' ')} = ${v}`).join('\n')}\n}}`;
}

export default function MapaWiki({ ano, cargo, turno, uf, daltonico, estado, cidades, totalCores, nomeArquivo, legenda, aoFechar, aoSlide, infobox, dadosInfobox, unidade = 'município' }: Props) {
  const [comInfobox, setComInfobox] = useState(true);
  const [copiadoIb, setCopiadoIb] = useState(false);
  const [modeloIb, setModeloIb] = useState(dadosInfobox?.modelo ?? '');
  const [copiada, setCopiada] = useState(false);
  const [quantas, setQuantas] = useState(Math.min(3, cidades.length));
  const [escolhidas, setEscolhidas] = useState<string[]>(() => cidades.slice(0, 3).map((c) => c.ibge));
  const [prontas, setProntas] = useState<Map<string, CidadeWiki>>(new Map());
  const [carregando, setCarregando] = useState(false);
  // muda a quantidade: as maiores (as escolhidas à mão ficam, se couberem)
  const mudarQuantas = (n: number) => {
    setQuantas(n);
    setEscolhidas((e) => {
      const fica = e.slice(0, n);
      for (const c of cidades) { if (fica.length >= n) break; if (!fica.includes(c.ibge)) fica.push(c.ibge); }
      return fica;
    });
  };
  const alternar = (ibge: string) => setEscolhidas((e) => (e.includes(ibge) ? e.filter((x) => x !== ibge) : e.length < 5 ? [...e, ibge] : e));
  useEffect(() => { setQuantas(escolhidas.length); }, [escolhidas]);

  useEffect(() => {
    const faltam = escolhidas.filter((i) => !prontas.has(i));
    if (!faltam.length) return;
    let vivo = true;
    setCarregando(true);
    Promise.all(faltam.map((i) => {
      const c = cidades.find((x) => x.ibge === i)!;
      return montarCidade({ ano, cargo, turno, uf, ibge: i, nome: c.nome, totalCores, corMunicipio: c.cor, contornoMunicipio: c.contorno, daltonico });
    })).then((rs) => {
      if (!vivo) return;
      setProntas((p) => { const n = new Map(p); for (const r of rs) n.set(r.ibge, r); return n; });
      setCarregando(false);
    }).catch(() => vivo && setCarregando(false));
    return () => { vivo = false; };
  }, [escolhidas]); // eslint-disable-line react-hooks/exhaustive-deps

  const final = useMemo(() => {
    const cs = escolhidas.map((i) => prontas.get(i)).filter((c): c is CidadeWiki => !!c && !!c.svg);
    if (cs.length !== escolhidas.length) return null;
    // na ordem do eleitorado
    cs.sort((a, b) => cidades.findIndex((x) => x.ibge === a.ibge) - cidades.findIndex((x) => x.ibge === b.ibge));
    return montarMapaWiki(estado, cs, undefined, comInfobox ? infobox : null);
  }, [escolhidas, prontas, estado, cidades, comInfobox, infobox]);
  const codigoIb = useMemo(() => (dadosInfobox ? codigoInfobox({ ...dadosInfobox, modelo: modeloIb || dadosInfobox.modelo }, `${nomeArquivo}-wikipedia.svg`, legenda ?? '') : ''), [dadosInfobox, modeloIb, nomeArquivo, legenda]);
  const url = useMemo(() => (final ? URL.createObjectURL(new Blob([final.svg], { type: 'image/svg+xml' })) : null), [final]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const salvar = (blob: Blob, ext: string) => {
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u; a.download = `${nomeArquivo}-wikipedia.${ext}`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  };
  const baixar = (formato: 'svg' | 'png') => {
    if (!final || !url) return;
    if (formato === 'svg') return salvar(new Blob([final.svg], { type: 'image/svg+xml' }), 'svg');
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = final.w; cv.height = final.h;
      cv.getContext('2d')?.drawImage(img, 0, 0, final.w, final.h);
      cv.toBlob((b) => { if (b) salvar(b, 'png'); }, 'image/png');
    };
    img.src = url;
  };

  return (
    <div className="slide-fundo" onPointerDown={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
      <div className="slide-janela" role="dialog" aria-modal="true" aria-label="Mapa para a Wikipédia">
        <header className="slide-topo">
          <h2>Mapa para a Wikipédia{unidade !== 'município' ? ' — por local de votação' : ''}</h2>
          <button type="button" className="slide-fechar" onClick={aoFechar} aria-label="Fechar">×</button>
        </header>
        <div className="slide-corpo">
          <div className="wiki-previa">
            {url ? <img src={url} alt={`Prévia do mapa: o estado por ${unidade} e as cidades em detalhe`} /> : <p>{carregando ? 'Montando as cidades…' : 'Escolha as cidades.'}</p>}
          </div>
          <div className="slide-campos">
            <label className="wiki-quantas">
              Cidades em detalhe: <strong>{quantas}</strong>
              <input type="range" min={0} max={Math.min(5, cidades.length)} value={quantas} onChange={(e) => mudarQuantas(Number(e.target.value))} />
            </label>
            <fieldset className="slide-menor">
              <legend>Cidades (as maiores pelo eleitorado; até 5)</legend>
              {cidades.slice(0, 15).map((c) => {
                const p = prontas.get(c.ibge);
                return (
                  <label key={c.ibge} className="slide-check">
                    <input type="checkbox" checked={escolhidas.includes(c.ibge)} disabled={!escolhidas.includes(c.ibge) && escolhidas.length >= 5} onChange={() => alternar(c.ibge)} />
                    {' '}{c.nome}{p ? <span className="slide-dica"> · {NOME_NIVEL[p.nivel]}</span> : null}
                  </label>
                );
              })}
              <p className="slide-dica">Cada cidade sai com o detalhe mais fino que o site tiver dela: locais de votação, bairros ou zonas eleitorais; sem nenhum, a cidade inteira.</p>
            </fieldset>
            {infobox?.blocos.length ? (
              <label className="slide-check"><input type="checkbox" checked={comInfobox} onChange={(e) => setComInfobox(e.target.checked)} /> Infobox na imagem (cores de cada candidato e quantos {unidade === 'município' ? 'municípios' : 'locais'} venceu em cada faixa)</label>
            ) : null}
            {dadosInfobox ? (
              <fieldset className="slide-menor">
                <legend>Infobox para a Wikipédia</legend>
                <label>Predefinição<input value={modeloIb} onChange={(e) => setModeloIb(e.target.value)} /></label>
                <textarea className="wiki-legenda" readOnly rows={12} value={codigoIb} onFocus={(e) => e.currentTarget.select()} />
                <button type="button" className="slide-baixar" onClick={() => navigator.clipboard?.writeText(codigoIb).then(() => { setCopiadoIb(true); setTimeout(() => setCopiadoIb(false), 2000); })}>{copiadoIb ? 'Copiado' : 'Copiar a infobox'}</button>
                <p className="slide-dica">Candidatos, cores, votos e %, titular e eleito, eleição anterior e seguinte, o mapa e a legenda. Confira a data e acrescente as fotos (imagem1, imagem2…) antes de publicar.</p>
              </fieldset>
            ) : null}
            {legenda ? (
              <fieldset className="slide-menor">
                <legend>Legenda para a Wikipédia</legend>
                <textarea className="wiki-legenda" readOnly rows={10} value={legenda} onFocus={(e) => e.currentTarget.select()} />
                <button type="button" className="slide-baixar" onClick={() => navigator.clipboard?.writeText(legenda).then(() => { setCopiada(true); setTimeout(() => setCopiada(false), 2000); })}>{copiada ? 'Copiada' : 'Copiar a legenda'}</button>
                <p className="slide-dica">{legenda.startsWith('{{Switcher') ? 'Com os dois turnos ({{Switcher}}): baixe também o mapa do outro turno (troque o turno e abra este quadro de novo); os nomes dos arquivos já estão no texto.' : `Cores, faixas de porcentagem e quantos ${unidade === 'município' ? 'municípios' : 'locais de votação'} cada candidato venceu em cada faixa, como o mapa pinta.`}</p>
              </fieldset>
            ) : null}
            <div className="wiki-botoes">
              <button type="button" className="slide-baixar" disabled={!final} onClick={() => baixar('svg')}>Baixar SVG (para a Wikipédia)</button>
              <button type="button" className="slide-baixar" disabled={!final} onClick={() => baixar('png')}>Baixar PNG</button>
              {aoSlide ? <button type="button" className="slide-baixar" disabled={!final} onClick={() => final && aoSlide({ svg: final.svg, w: final.w, h: final.h })}>Gerar slide com este mapa</button> : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
