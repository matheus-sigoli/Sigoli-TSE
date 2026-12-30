'use client';
// Logos dos partidos (ADR 0068, 0072, 0079, 0096): a mesma escolha para o slide e para a lista de resultados.
import { useEffect, useState } from 'react';

type Manifesto = Record<string, Record<string, [number, number | null, string][]>>;
/** public/logos/filiacao.json: {país: {ano: {NOME DO CANDIDATO: {k: chave da logo no manifesto, s: sigla}}}} */
type Filiacoes = Record<string, Record<string, Record<string, { k?: string; s?: string }>>>;

export const pastaLogo = (s: string) => s.replace(/[<>:"/\\|?*]/g, '-').trim().replace(/\.+$/, '');
/** a mesma chave em maiúsculas e com os espaços juntados («Coligação  Lula Presidente» = «COLIGAÇÃO LULA PRESIDENTE») */
export const normalizarChave = (s: string) => pastaLogo(s).toUpperCase().replace(/\s+/g, ' ').trim();

export interface ItemLogo { nome: string; partido?: string; logo?: string; logoCol?: string }
export interface LogoAchada { url: string | null; sigla?: string }

let base: Promise<[Manifesto, Filiacoes]> | null = null;
const json = (u: string) => fetch(u).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
const carregarBase = () => (base ??= Promise.all([json('/logos/manifest.json'), json('/logos/filiacao.json')]) as Promise<[Manifesto, Filiacoes]>);

/** logo do período da eleição: «1982-1992» vale de 1982 a 1992; sem anos vale sempre; num buraco entre períodos,
 *  vale a mais próxima até 2 anos de distância */
function escolher(ls: [number, number | null, string][], ano: number) {
  const ok = ls.filter(([de, ate]) => de <= ano && (ate === null || ano <= ate));
  if (ok.length) return ok[ok.length - 1][2];
  const dist = (de: number, ate: number | null) => (ano < de ? de - ano : ate !== null && ano > ate ? ano - ate : 0);
  const perto = ls.map((e) => [dist(e[0], e[1]), e] as const).filter(([d]) => d <= 2).sort((x, y) => x[0] - y[0])[0];
  return perto?.[1][2];
}

export async function acharLogos(pais: string, anoTxt: string | number, itens: ItemLogo[]): Promise<LogoAchada[]> {
  const [m, fil] = await carregarBase();
  const doPais = m[pais] ?? {};
  const ano = parseInt(String(anoTxt), 10) || 9999;
  const filDoAno = fil[pais]?.[String(ano)] ?? {};
  // ED (Esquerda Democrática, 1945–1949) é o partido que virou o PSB: a mesma logo, com o nome ED
  const mesmo = (x: string) => (pais === 'br' && ano < 1966 && normalizarChave(x) === 'ED' ? 'PSB' : x);
  const achar = (x?: string) => (x ? doPais[mesmo(x)] ?? doPais[normalizarChave(mesmo(x))] : undefined);
  return itens.map((c) => {
    // filiação do candidato na eleição (ADR 0079): quando a chave é o nome da pessoa, vale a logo do partido dela
    const f = filDoAno[normalizarChave(c.logo ?? '')] ?? filDoAno[normalizarChave(c.nome)] ?? filDoAno[normalizarChave(c.partido ?? '')];
    // a logo da coligação, se houver, vale no lugar da do partido
    const doCol = achar(c.logoCol);
    const ls0 = (doCol && escolher(doCol, ano) ? doCol : undefined) ?? achar(c.logo) ?? achar(pastaLogo(c.partido ?? ''));
    const ls = (ls0 && escolher(ls0, ano) ? ls0 : undefined) ?? achar(f?.k) ?? [];
    const a = escolher(ls, ano);
    return { url: a ? `/logos/${pais}/${encodeURIComponent(a)}` : null, ...(f?.s ? { sigla: f.s } : {}) };
  });
}

/** URLs das logos de uma lista; `chave` muda quando a lista muda */
export function useLogos(pais: string | undefined, ano: string | number, itens: ItemLogo[], chave: string): (string | null)[] {
  const [urls, setUrls] = useState<(string | null)[]>([]);
  useEffect(() => {
    let vivo = true;
    if (!pais) { setUrls([]); return; }
    acharLogos(pais, ano, itens).then((r) => { if (vivo) setUrls(r.map((x) => x.url)); });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pais, ano, chave]);
  return urls;
}
