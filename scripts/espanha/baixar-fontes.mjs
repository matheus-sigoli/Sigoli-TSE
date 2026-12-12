// Baixa as fontes da Espanha (roda no GitHub Actions, que alcança os sites oficiais):
//  - 2026 (29-N), escrutínio provisório do Ministerio del Interior: resultados.29neleccionesgenerales.com (API pública
//    da página oficial): estrutura (nomenclator), catálogo de candidaturas e, por província, o resultado de cada município.
//  - Microdados oficiais (infoelectoral.interior.gob.es) que não estão no acervo de JaimeObregon/infoelectoral.
// Grava tudo compacto em ./fontes-es (vai para o ramo espanha-fontes).
import { mkdir, writeFile } from 'node:fs/promises';

const OUT = 'fontes-es';
await mkdir(`${OUT}/2026`, { recursive: true });
await mkdir(`${OUT}/infoelectoral`, { recursive: true });
const log = [];
const API = 'https://resultados.29neleccionesgenerales.com/backend-difu';
const pegar = async (url, tentativas = 4) => {
  for (let i = 0; i < tentativas; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (Sigoli.TSE; dados eleitorais)' } });
      if (r.ok) return r;
      log.push(`${r.status} ${url}`);
    } catch (e) { log.push(`erro ${url}: ${e.message}`); }
    await new Promise((res) => setTimeout(res, 3000 * (i + 1)));
  }
  return null;
};
const v = (o) => (o && typeof o === 'object' ? o.pro ?? o.def ?? null : o ?? null);
const d = (o) => (o && typeof o === 'object' ? o.def ?? o.pro ?? null : o ?? null);

// ---- 2026
const nom = await (await pegar(`${API}/nomenclator/getNomenclator`))?.json();
const catalogo = await (await pegar(`${API}/nomenclator/getPartidosColorAgrup`))?.json();
await writeFile(`${OUT}/2026/candidaturas.json`, JSON.stringify(catalogo));
if (nom) {
  const ambitos = nom.amb.find((a) => a.elec === 2).ambitos;
  const provincias = ambitos.filter((a) => a.l === 30);
  const resumo = (m) => {
    const e = m.escrutinio ?? {};
    return {
      co: m.codigo, n: m.nombre, l: m.nivel, cera: m.isCera ?? 0, censo: m.censoINE, censoNoche: m.censoNoche, mesas: m.numMesas,
      escrut: v(e.porcMesasEscrutadas), votantes: v(e.votosTotales), validos: v(e.votosValidos), blancos: v(e.votosBlancos), nulos: v(e.votosNulos),
      p: (e.partidos ?? []).map((p) => [p.codigo, v(p.votos), v(p.cargos)]),
      // 2023 (23-J), definitivo: a página oficial traz o resultado anterior completo de cada território para comparar
      ant: (m.escrutinioAnt ?? []).filter((x) => x.convocatoria === '07-23').map((x) => ({
        votantes: d(x.votosTotales), validos: d(x.votosValidos), blancos: d(x.votosBlancos), nulos: d(x.votosNulos), abst: d(x.abstencion),
        resto: d(x.partidoResto?.votos), p: (x.partidos ?? []).map((p) => [p.codigo, d(p.votos), d(p.cargos)]),
      }))[0] ?? null,
    };
  };
  // Espanha e províncias (com cadeiras)
  const esp = await (await pegar(`${API}/scope/data/getScopeData/${ambitos.find((a) => a.l === 1).c}/1/2/1/1/30`))?.json();
  if (esp) await writeFile(`${OUT}/2026/provincias.json`, JSON.stringify({ espanha: resumo(esp), provincias: esp.mapa.map(resumo) }));
  // municípios, por província
  const municipios = [];
  for (const p of provincias) {
    const j = await (await pegar(`${API}/scope/data/getScopeData/${p.c}/1/2/1/1/90`))?.json();
    if (!j) { log.push(`sem municípios: ${p.co}`); continue; }
    for (const m of j.mapa ?? []) municipios.push({ prov: p.co, ...resumo(m) });
  }
  await writeFile(`${OUT}/2026/municipios.json`, JSON.stringify(municipios));
  log.push(`2026: ${provincias.length} províncias, ${municipios.length} municípios`);
}

// ---- microdados oficiais que faltam (Congreso, por município)
for (const f of ['02198910_MUNI', '02199306_MUNI', '02202307_MUNI']) {
  const r = await pegar(`https://infoelectoral.interior.gob.es/estaticos/docxl/apliextr/${f}.zip`, 3);
  if (r) { await writeFile(`${OUT}/infoelectoral/${f}.zip`, Buffer.from(await r.arrayBuffer())); log.push(`ok ${f}`); }
}
await writeFile(`${OUT}/log.txt`, log.join('\n') + '\n');
console.log(log.join('\n'));
