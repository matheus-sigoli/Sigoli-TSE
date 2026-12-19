/**
 * Idioma do site (ADR 0053): o texto é escrito em português e traduzido na página, por dicionário
 * (public/i18n/{en,es,fr}.json, montado de i18n/traducoes.tsv). Nomes de lugares, partidos e
 * candidatos ficam como estão.
 */
export const IDIOMAS = [
  { id: 'pt', rotulo: 'PT', nome: 'Português', html: 'pt-BR' },
  { id: 'en', rotulo: 'EN', nome: 'English', html: 'en' },
  { id: 'es', rotulo: 'ES', nome: 'Español', html: 'es' },
  { id: 'fr', rotulo: 'FR', nome: 'Français', html: 'fr' },
] as const;
export type Idioma = (typeof IDIOMAS)[number]['id'];
export const CHAVE_IDIOMA = 'sigoli:idioma';
export const EVENTO_IDIOMA = 'sigoli:idioma';

const valido = (x: string | null | undefined): x is Idioma => IDIOMAS.some((i) => i.id === x);

export function idiomaAtual(): Idioma {
  if (typeof window === 'undefined') return 'pt';
  const url = new URLSearchParams(location.search).get('lang');
  if (valido(url)) return url;
  try {
    const salvo = localStorage.getItem(CHAVE_IDIOMA);
    if (valido(salvo)) return salvo;
  } catch {}
  return 'pt';
}

export function escolherIdioma(i: Idioma) {
  try { localStorage.setItem(CHAVE_IDIOMA, i); } catch {}
  const u = new URL(location.href);
  if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); history.replaceState(history.state, '', u); }
  window.dispatchEvent(new CustomEvent(EVENTO_IDIOMA, { detail: i }));
}

interface Dicionario { exato: Record<string, string>; padroes: [string, string][] }
interface Compilado { exato: Map<string, string>; padroes: { re: RegExp; tr: string; ordem: number[] }[]; cache: Map<string, string | null> }

const escapa = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function compilar(d: Dicionario): Compilado {
  const padroes = d.padroes.map(([pt, tr]) => {
    const ordem: number[] = [];
    const fonte = pt.split(/(\{\d\})/).map((p) => {
      const m = /^\{(\d)\}$/.exec(p);
      if (m) { ordem.push(Number(m[1])); return '(.+?)'; }
      return escapa(p);
    }).join('');
    return { re: new RegExp(`^${fonte}$`), tr, ordem };
  });
  return { exato: new Map(Object.entries(d.exato)), padroes, cache: new Map() };
}

/** traduz um trecho já sem espaços nas pontas; null se não sabe */
function trecho(c: Compilado, s: string, prof = 0, partir = true): string | null {
  if (!/[A-Za-zÀ-ú]/.test(s)) return null;
  const chave = partir ? s : `\u0000${s}`;
  const guardado = c.cache.get(chave);
  if (guardado !== undefined) return guardado;
  let r: string | null = c.exato.get(s) ?? null;
  if (r === null && prof < 3) {
    for (const p of c.padroes) {
      const m = p.re.exec(s);
      if (!m) continue;
      const valores: string[] = [];
      p.ordem.forEach((n, i) => { valores[n] = m[i + 1]; });
      r = p.tr.replace(/\{(\d)\}/g, (_, n) => {
        const v = valores[Number(n)] ?? '';
        return trecho(c, v.trim(), prof + 1) ?? v;
      });
      break;
    }
  }
  if (r === null && prof === 0 && partir) {
    // frases juntadas no código: traduz cada uma que se conhece
    // separadores ficam como estão (pares do split, com o grupo de captura)
    const partes = s.split(/(\s+·\s+|(?<=[.;!?])\s+|^·\s+)/);
    if (partes.length > 1) {
      let algum = false;
      const t = partes.map((p, i) => {
        if (i % 2 === 1 || !p) return p;
        const x = trecho(c, p, 1);
        if (x !== null) algum = true;
        return x ?? p;
      });
      if (algum) r = t.join('');
    }
  }
  c.cache.set(chave, r);
  return r;
}

/** números no jeito de cada língua (o site escreve 1.234,5) */
function numeros(s: string, lang: Idioma) {
  if (lang === 'en') return s.replace(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+,\d+/g, (n) => n.replace(/\./g, '\u0001').replace(/,/g, '.').replace(/\u0001/g, ','));
  if (lang === 'fr') return s.replace(/\d{1,3}(?:\.\d{3})+(?=\D|$)/g, (n) => n.replace(/\./g, '\u202f'));
  return s;
}

/** inteiro: só aceita a tradução da frase inteira (sem partir em frases); devolve null se não há */
export function traduzirInteiro(c: Compilado, lang: Idioma, texto: string): string | null {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(texto)!;
  const nucleo = m[2].replace(/\s+/g, ' ');
  const t = nucleo ? trecho(c, nucleo, 0, false) : null;
  return t === null ? null : m[1] + numeros(t, lang) + m[3];
}

export function traduzir(c: Compilado, lang: Idioma, texto: string): string {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(texto)!;
  const nucleo = m[2].replace(/\s+/g, ' ');
  if (!nucleo) return texto;
  const t = trecho(c, nucleo);
  return m[1] + numeros(t ?? nucleo, lang) + m[3];
}
