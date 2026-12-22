'use client';
/**
 * Seletor de cor (ADR 0056): troca a cor de um partido ou candidato por outra faixa da tabela do degradê. No Brasil
 * (Painel.tsx) e em todos os outros países. A escolha fica no navegador (`sigoli:cores`) e vale em todos os mapas;
 * nos outros países a chave é a do partido no país (ex.: «FR-LREM»), dada por origemDaCor.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { definirCoresEscolhidas, faixasEmLista, gerarFaixas, opcoesDeCor, origemDaCor, type Faixas, type OpcaoCor } from '@/lib/cores';
import anotadas from '@config/cores-anotadas.json';

export const IconeCor = () => (
  <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden><path d="M8 1.5a6.5 6.5 0 1 0 0 13c.9 0 1.4-.6 1.4-1.3 0-.4-.2-.7-.4-1-.2-.3-.4-.6-.4-1 0-.7.6-1.2 1.3-1.2h1.6A3 3 0 0 0 14.5 7C14.5 4 11.6 1.5 8 1.5Z" fill="currentColor" /><circle cx="4.6" cy="7.4" r="1.1" fill="var(--surface)" /><circle cx="6.8" cy="4.6" r="1.1" fill="var(--surface)" /><circle cx="10.2" cy="4.8" r="1.1" fill="var(--surface)" /></svg>
);

/** cores escolhidas (localStorage, as mesmas do mapa do Brasil); `versao` muda a cada escolha, para refazer as cores */
export function useCoresEscolhidas() {
  const [escolhidas, setEscolhidas] = useState<Record<string, string[]>>({});
  const [versao, setVersao] = useState(0);
  useEffect(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem('sigoli:cores') || '{}');
      if (salvo && typeof salvo === 'object') { definirCoresEscolhidas(salvo); setEscolhidas(salvo); setVersao((v) => v + 1); }
    } catch {}
  }, []);
  const gravar = (novo: Record<string, string[]>) => {
    definirCoresEscolhidas(novo);
    try { if (Object.keys(novo).length) localStorage.setItem('sigoli:cores', JSON.stringify(novo)); else localStorage.removeItem('sigoli:cores'); } catch {}
    setEscolhidas(novo); setVersao((v) => v + 1);
  };
  const escolher = useCallback((chave: string, faixas: string[] | null) => {
    setEscolhidas((atual) => {
      const novo = { ...atual };
      if (faixas) novo[chave] = faixas; else delete novo[chave];
      definirCoresEscolhidas(novo);
      try { localStorage.setItem('sigoli:cores', JSON.stringify(novo)); } catch {}
      return novo;
    });
    setVersao((v) => v + 1);
  }, []);
  const restaurar = useCallback(() => gravar({}), []);
  return { escolhidas, versao, escolher, restaurar };
}

/** botão da paleta ao lado de um candidato e o seletor aberto por ele (outros países) */
export function useTrocaDeCor(cores: Faixas[], daltonico: boolean, c: ReturnType<typeof useCoresEscolhidas>, pais?: { nome: string; rotulos: string[] }) {
  const [aberto, setAberto] = useState<{ i: number; nome: string; partido: string } | null>(null);
  const botao = (i: number, nome: string, partido: string) => {
    if (daltonico || !origemDaCor(cores[i])) return null;
    return (
      <button type="button" className="trocar-cor" title={`Trocar a cor de ${nome}`} aria-label={`Trocar a cor de ${nome}`}
        onClick={(e) => { e.stopPropagation(); setAberto({ i, nome, partido }); }}>
        <IconeCor />
      </button>
    );
  };
  const o = aberto ? origemDaCor(cores[aberto.i]) : undefined;
  // as cores do país: as dos partidos desta eleição e as anotadas na tabela para o país (em vez da tabela do Brasil)
  const doPais = pais ? coresDoPais(pais.nome, pais.rotulos, cores, aberto?.i ?? -1) : undefined;
  const seletor = aberto && o ? (
    <SeletorCor partido={o.sigla} rotulo={aberto.partido || aberto.nome} nome={aberto.nome} ordem={o.ordem} atual={cores[aberto.i]} doPais={doPais} nomePais={pais?.nome}
      escolhidas={c.escolhidas} aoEscolher={(k, f) => { c.escolher(k, f); setAberto(null); }}
      aoRestaurarTodas={() => { c.restaurar(); setAberto(null); }} aoFechar={() => setAberto(null)} />
  ) : null;
  return { botao, seletor };
}

function coresDoPais(nome: string, rotulos: string[], cores: Faixas[], atual: number): OpcaoCor[] {
  const vistas = new Set<string>(), r: OpcaoCor[] = [];
  const por = (rotulo: string, f: Faixas | undefined) => {
    if (!f?.['50']) return;
    const b = f['50'].toUpperCase();
    if (vistas.has(b)) return;
    vistas.add(b); r.push({ rotulo, faixas: f });
  };
  rotulos.forEach((rt, i) => { if (i !== atual) por(rt, cores[i]); });
  for (const x of (anotadas as { regras: { pais: string; partido: string; cor: string }[] }).regras) if (x.pais === nome) por(x.partido, gerarFaixas(x.cor));
  return r;
}
const HEX = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i;
const normHex = (h: string) => { let x = h.trim().replace(/^#/, ''); if (x.length === 3) x = x.split('').map((c) => c + c).join(''); return `#${x.toUpperCase()}`; };

/** Seletor de cor do partido: as faixas dele na tabela do degradê, as demais faixas da tabela (ou as do país) e uma cor
 * qualquer pelo código hexadecimal, com o degradê gerado do mesmo jeito que o da tabela. */
export function SeletorCor({ partido, rotulo, nome, ordem, atual, escolhidas, aoEscolher, aoRestaurarTodas, aoFechar, doPais, nomePais }: {
  /** outros países: as cores dos partidos do país, no lugar da tabela do Brasil */
  doPais?: OpcaoCor[];
  nomePais?: string;
  partido: string;
  /** nome do partido no título (outros países: a chave interna não serve) */
  rotulo?: string;
  nome: string;
  /** posição do candidato dentro do partido no mapa (1 = o mais votado do partido) */
  ordem: number;
  atual: Faixas;
  escolhidas: Record<string, string[]>;
  aoEscolher: (chave: string, faixas: string[] | null) => void;
  aoRestaurarTodas: () => void;
  aoFechar: () => void;
}) {
  const { chave, proprias, outras } = opcoesDeCor(partido, ordem);
  const nomePartido = rotulo ?? partido;
  const titulo = ordem > 1 ? `Cor de ${nome} (${nomePartido})` : rotulo ? `Cor de ${rotulo}` : `Cor do ${partido}`;
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    caixa.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar(); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [aoFechar]);
  const base = atual['50'].toUpperCase();
  const temEscolha = !!escolhidas[chave];
  const [hex, setHex] = useState(base);
  const hexOk = HEX.test(hex);
  const personalizada = hexOk ? gerarFaixas(normHex(hex)) : null;
  const nEscolhidas = Object.keys(escolhidas).length;
  const opcao = (o: OpcaoCor) => (
    <li key={o.rotulo + o.faixas['50']}>
      <button
        type="button"
        className="opcao-cor"
        aria-pressed={o.faixas['50'].toUpperCase() === base}
        onClick={() => aoEscolher(chave, faixasEmLista(o.faixas))}
      >
        <span className="degrade" aria-hidden>
          {faixasEmLista(o.faixas).map((c, i) => <i key={i} style={{ background: c }} />)}
        </span>
        <span className="opcao-rotulo">{o.rotulo}</span>
      </button>
    </li>
  );
  return (
    <div className="seletor-fundo" onClick={aoFechar}>
      <div className="seletor-cor" role="dialog" aria-modal="true" aria-label={titulo} tabIndex={-1} ref={caixa} onClick={(e) => e.stopPropagation()}>
        <div className="seletor-topo">
          <strong>{titulo}</strong>
          <button type="button" className="fechar" aria-label="Fechar" onClick={aoFechar}>×</button>
        </div>
        <p className="dica">
          {ordem > 1
            ? `Escolha uma faixa da tabela do degradê. Vale só para este candidato, o ${ordem}º mais votado do ${nomePartido} neste mapa: o mais votado do partido segue com a cor dele. Fica salvo neste navegador (e vale para o ${ordem}º do ${nomePartido} em outros mapas com mais de um candidato do partido).`
            : 'Escolha uma faixa da tabela do degradê. Vale para este partido em todos os mapas; quando ele tem mais de um candidato no mesmo mapa (Senado com duas vagas), só para o mais votado. Fica salvo neste navegador.'}
        </p>
        <h3>Cor pelo código hexadecimal</h3>
        <div className="cor-hex">
          <input type="color" aria-label="Escolher a cor" value={hexOk ? normHex(hex) : base} onChange={(e) => setHex(e.target.value.toUpperCase())} />
          <input type="text" aria-label="Código hexadecimal" value={hex} maxLength={7} spellCheck={false} onChange={(e) => setHex(e.target.value)} placeholder="#0CA3B5" />
          <span className="degrade" aria-hidden>{personalizada ? faixasEmLista(personalizada).map((c, i) => <i key={i} style={{ background: c }} />) : null}</span>
          <button type="button" disabled={!personalizada} onClick={() => personalizada && aoEscolher(chave, faixasEmLista(personalizada))}>Usar</button>
        </div>
        <p className="dica">O degradê sai da cor escolhida do mesmo jeito que os da tabela: mais clara nas faixas baixas e mais escura nas altas.</p>
        {doPais ? (
          <>
            <h3>Cor atual</h3>
            <ul className="opcoes-cor">{opcao({ rotulo: 'Atual', faixas: atual })}</ul>
            {doPais.length ? <><h3>{nomePais ? `Cores dos partidos (${nomePais})` : 'Cores dos partidos do país'}</h3><ul className="opcoes-cor">{doPais.map(opcao)}</ul></> : null}
          </>
        ) : (
          <>
            <h3>Cores do partido na tabela</h3>
            <ul className="opcoes-cor">{proprias.map(opcao)}</ul>
            <h3>Outras cores da tabela</h3>
            <ul className="opcoes-cor">{outras.map(opcao)}</ul>
          </>
        )}
        <div className="seletor-acoes">
          {temEscolha ? <button type="button" onClick={() => aoEscolher(chave, null)}>Voltar à cor automática</button> : null}
          {nEscolhidas > (temEscolha ? 1 : 0) ? <button type="button" onClick={aoRestaurarTodas}>Restaurar todas as cores ({nEscolhidas})</button> : null}
        </div>
      </div>
    </div>
  );
}
