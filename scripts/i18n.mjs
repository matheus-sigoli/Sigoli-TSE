// Monta public/i18n/{en,es,fr}.json a partir de i18n/traducoes.tsv (pt → en, es, fr). ADR 0053.
// Linhas com {0}, {1}… viram padrões: o que entra no lugar de cada {n} é traduzido também, se houver tradução.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const linhas = readFileSync('i18n/traducoes.tsv', 'utf8').split('\n').slice(1).filter(Boolean);
const saida = { en: { exato: {}, padroes: [] }, es: { exato: {}, padroes: [] }, fr: { exato: {}, padroes: [] } };
const ENT = { '&apos;': "'", '&quot;': '"', '&amp;': '&', '&ldquo;': '“', '&rdquo;': '”', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ' };
const limpa = (s) => (s ?? '').replace(/&[a-z]+;/g, (e) => ENT[e] ?? e).replace(/\s+/g, ' ').trim();
for (const l of linhas) {
  const [pt, ...trs] = l.split('\t').map(limpa);
  ['en', 'es', 'fr'].forEach((lang, i) => {
    const tr = trs[i];
    if (!tr || tr === pt) return;
    if (/\{\d\}/.test(pt)) {
      // padrão só com marcadores e pontuação pegaria qualquer texto
      if (pt.replace(/\{\d\}/g, '').replace(/[^A-Za-zÀ-ú]/g, '').length < 3) return;
      saida[lang].padroes.push([pt, tr]);
    } else saida[lang].exato[pt] = tr;
  });
}
// glossário: frases trocadas uma a uma nas listas de cargos e estados (anos antigos do Brasil)
const gl = readFileSync('i18n/glossario.tsv', 'utf8').split('\n').slice(1).filter(Boolean).map((l) => l.split('\t').map(limpa));
gl.sort((a, b) => b[0].length - a[0].length);
['en', 'es', 'fr'].forEach((lang, i) => { saida[lang].glossario = gl.map((g) => [g[0], g[i + 1]]); });
mkdirSync('public/i18n', { recursive: true });
for (const [lang, d] of Object.entries(saida)) {
  // mais texto fixo primeiro: o padrão mais específico ganha
  d.padroes.sort((a, b) => b[0].replace(/\{\d\}/g, '').length - a[0].replace(/\{\d\}/g, '').length);
  writeFileSync(`public/i18n/${lang}.json`, JSON.stringify(d));
  console.log(lang, Object.keys(d.exato).length, 'exatos,', d.padroes.length, 'padrões');
}
