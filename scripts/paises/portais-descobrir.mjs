// Abre os portais de resultados dos órgãos eleitorais e lista os pedidos de dados (XHR/fetch) e os links de download,
// para achar de onde baixar os resultados (roda no GitHub Actions, portais-descobrir.yml; só imprime).
import { chromium } from 'playwright';
const PORTAIS = JSON.parse(process.env.PORTAIS);
const nav = await chromium.launch();
for (const url of PORTAIS) {
  const pg = await nav.newPage();
  const pedidos = new Set();
  pg.on('request', (r) => { if (['xhr', 'fetch'].includes(r.resourceType())) pedidos.add(`${r.method()} ${r.url()}`); });
  console.log('\n##', url);
  try {
    await pg.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  } catch (e) { console.log('goto', e.message.slice(0, 200)); }
  await pg.waitForTimeout(8000);
  const links = await pg.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => `${a.innerText.trim().slice(0, 60)} | ${a.href}`)).catch(() => []);
  for (const p of pedidos) console.log('REQ', p.slice(0, 300));
  for (const l of links) if (/csv|xls|zip|json|descarg|download|datos|resultado|api/i.test(l)) console.log('LINK', l.slice(0, 300));
  const texto = await pg.evaluate(() => document.body?.innerText?.slice(0, 1500) ?? '').catch(() => '');
  console.log('TEXTO', texto.replace(/\s+/g, ' ').slice(0, 1500));
  await pg.close();
}
await nav.close();
