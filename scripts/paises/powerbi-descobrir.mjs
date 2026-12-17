// Abre um relatório público do Power BI e guarda as respostas de dados (querydata, schema), para ver que campos ele
// tem (ex.: coordenadas dos locais de votação). Roda no Actions (powerbi-descobrir.yml); grava em ./out.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('out', { recursive: true });
const nav = await chromium.launch();
const pg = await nav.newPage({ viewport: { width: 1600, height: 1000 } });
let n = 0;
pg.on('response', async (r) => {
  const u = r.url();
  if (!/querydata|conceptualschema|modelsAndExploration|exploration/i.test(u)) return;
  try {
    const b = await r.body();
    const f = `out/resp-${String(++n).padStart(3, '0')}.json`;
    writeFileSync(f, b);
    console.log('RESP', f, b.length, u.slice(0, 160));
    if (r.request().postData()) writeFileSync(f.replace('resp', 'req'), r.request().postData());
  } catch { /* */ }
});
await pg.goto(process.env.URL, { waitUntil: 'networkidle', timeout: 120000 }).catch((e) => console.log('goto', e.message));
await pg.waitForTimeout(20000);
await pg.screenshot({ path: 'out/pagina.png' });
console.log('TEXTO', (await pg.evaluate(() => document.body?.innerText ?? '')).replace(/\s+/g, ' ').slice(0, 2000));
// páginas do relatório (abas no rodapé)
const abas = await pg.locator('[role="tab"], .pbi-glyph-chevronrightmedium').count().catch(() => 0);
console.log('ABAS', abas);
await nav.close();
