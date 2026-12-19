'use client';
/**
 * Tradução da página (ADR 0053): troca o texto em português pelo do dicionário, nó a nó, e segue
 * as mudanças que o React faz. Guarda o original de cada nó para voltar ao português.
 */
import { useEffect } from 'react';
import { EVENTO_IDIOMA, IDIOMAS, compilar, idiomaAtual, traduzir, traduzirInteiro, type Idioma } from '@/lib/idioma';

const ATRIBUTOS = ['placeholder', 'title', 'aria-label', 'alt'];
const PULA = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE']);

export default function Tradutor() {
  useEffect(() => {
    const originais = new WeakMap<Node, string>();
    const postos = new WeakMap<Node, string>();
    const attrOrig = new WeakMap<Element, Record<string, string>>();
    const attrPostos = new WeakMap<Element, Record<string, string>>();
    const mexidos = new Set<WeakRef<Node>>();
    let dic: ReturnType<typeof compilar> | null = null;
    let lang: Idioma = 'pt';
    let obs: MutationObserver | null = null;
    let tituloOrig: string | null = null;
    const cacheDic = new Map<Idioma, ReturnType<typeof compilar>>();
    // textos sem tradução (para conferir o dicionário: window.__sigoliFaltam)
    const faltam = new Set<string>();
    (window as unknown as { __sigoliFaltam: Set<string> }).__sigoliFaltam = faltam;

    const pular = (el: Element | null) => {
      for (let e = el; e; e = e.parentElement) {
        if (PULA.has(e.tagName) || e.tagName.toLowerCase() === 'svg' || e.getAttribute('translate') === 'no' || e.classList.contains('notranslate')) return true;
      }
      return false;
    };
    const origDe = (n: Text) => {
      const atual = n.nodeValue ?? '';
      if (postos.get(n) !== atual) originais.set(n, atual); // o React escreveu de novo
      return originais.get(n) ?? atual;
    };
    const por = (n: Text, t: string) => {
      postos.set(n, t);
      if (t !== n.nodeValue) { n.nodeValue = t; mexidos.add(new WeakRef(n)); }
    };
    const noTexto = (n: Text) => {
      if (!dic || pular(n.parentElement)) return;
      // vários textos seguidos num elemento só ({n}º turno, «Vencedor em {n} locais»): traduz a frase inteira
      const pai = n.parentElement;
      const irmaos = pai ? Array.from(pai.childNodes) : [];
      if (irmaos.length > 1 && irmaos.every((x) => x.nodeType === Node.TEXT_NODE)) {
        const textos = irmaos as Text[];
        const origs = textos.map(origDe);
        const junto = origs.join('');
        let t = traduzirInteiro(dic, lang, junto);
        const cada = origs.map((o) => traduzir(dic!, lang, o));
        // pedaço com letras que ficou igual: tenta a frase inteira, partida em « · » e frases
        if (t === null && cada.some((x, i) => x === origs[i] && /[A-Za-zÀ-ú]{2}/.test(x))) {
          const j = traduzir(dic, lang, junto);
          if (j !== junto) t = j;
        }
        if (t !== null) { textos.forEach((x, i) => por(x, i === 0 ? t! : '')); return; }
        textos.forEach((x, i) => por(x, cada[i]));
        return;
      }
      const o = origDe(n);
      const t = traduzir(dic, lang, o);
      if (t === o && /[A-Za-zÀ-ú]{3}/.test(o)) faltam.add(o.trim());
      por(n, t);
    };
    const noElemento = (el: Element) => {
      if (!dic || pular(el)) return;
      for (const a of ATRIBUTOS) {
        const v = el.getAttribute(a);
        if (v === null) continue;
        const o = attrOrig.get(el) ?? {}; const p = attrPostos.get(el) ?? {};
        if (p[a] !== v) o[a] = v;
        const t = traduzir(dic, lang, o[a] ?? v);
        p[a] = t; attrOrig.set(el, o); attrPostos.set(el, p);
        if (t !== v) { el.setAttribute(a, t); mexidos.add(new WeakRef(el)); }
      }
    };
    const varrer = (raiz: Node) => {
      if (raiz.nodeType === Node.TEXT_NODE) { noTexto(raiz as Text); return; }
      if (raiz.nodeType !== Node.ELEMENT_NODE && raiz.nodeType !== Node.DOCUMENT_NODE) return;
      if (raiz.nodeType === Node.ELEMENT_NODE) noElemento(raiz as Element);
      const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (n.nodeType === Node.TEXT_NODE) noTexto(n as Text); else noElemento(n as Element);
      }
    };
    const titulo = () => {
      if (!dic) return;
      if (tituloOrig === null || (document.title !== traduzir(dic, lang, tituloOrig))) tituloOrig = document.title;
      const t = traduzir(dic, lang, tituloOrig);
      if (document.title !== t) document.title = t;
    };
    const restaurar = () => {
      obs?.disconnect(); obs = null;
      for (const r of mexidos) {
        const n = r.deref();
        if (!n) continue;
        if (n.nodeType === Node.TEXT_NODE) {
          const o = originais.get(n);
          if (o !== undefined && postos.get(n) === n.nodeValue) n.nodeValue = o;
          postos.delete(n);
        } else {
          const el = n as Element; const o = attrOrig.get(el); const p = attrPostos.get(el);
          if (o && p) for (const a of Object.keys(o)) if (el.getAttribute(a) === p[a]) el.setAttribute(a, o[a]);
          attrPostos.delete(el);
        }
      }
      mexidos.clear();
      if (tituloOrig !== null) { document.title = tituloOrig; tituloOrig = null; }
    };
    const aplicar = async (novo: Idioma) => {
      restaurar();
      lang = novo;
      document.documentElement.lang = IDIOMAS.find((i) => i.id === novo)!.html;
      if (novo === 'pt') { dic = null; return; }
      let c = cacheDic.get(novo);
      if (!c) {
        try {
          const r = await fetch(`/i18n/${novo}.json`);
          if (!r.ok) return;
          c = compilar(await r.json(), novo);
          cacheDic.set(novo, c);
        } catch { return; }
      }
      if (lang !== novo) return;
      dic = c;
      varrer(document.body);
      titulo();
      obs = new MutationObserver((ms) => {
        for (const m of ms) {
          if (m.type === 'characterData') noTexto(m.target as Text);
          else if (m.type === 'attributes') noElemento(m.target as Element);
          else m.addedNodes.forEach(varrer);
        }
        titulo();
      });
      obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS });
      const t = document.querySelector('title');
      if (t) obs.observe(t, { childList: true, characterData: true, subtree: true });
    };
    const aoTrocar = (e: Event) => { void aplicar((e as CustomEvent<Idioma>).detail); };
    window.addEventListener(EVENTO_IDIOMA, aoTrocar);
    const inicial = idiomaAtual();
    if (inicial !== 'pt') void aplicar(inicial);
    return () => { window.removeEventListener(EVENTO_IDIOMA, aoTrocar); restaurar(); };
  }, []);
  return null;
}
