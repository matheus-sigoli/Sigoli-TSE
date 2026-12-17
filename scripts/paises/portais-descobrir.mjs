// Abre portais de resultados e lista os pedidos de dados (XHR/fetch) que a página faz, com um trecho da resposta,
// para achar a API por trás (roda no Actions, portais-descobrir.yml; só imprime).
import { chromium } from 'playwright';
const PORTAIS = JSON.parse(process.env.PORTAIS);
const nav = await chromium.launch();
for (const url of PORTAIS) {
  const pg = await nav.newPage();
  const vistos = [];
  pg.on('response', async (r) => {
    const t = r.request().resourceType();
    if (!['xhr', 'fetch'].includes(t)) return;
    let corpo = '';
    try { corpo = (await r.text()).slice(0, 400).replace(/\s+/g, ' '); } catch { /* */ }
    vistos.push(`${r.status()} ${r.url()} :: ${corpo}`);
  });
  console.log('\n##', url);
  try { await pg.goto(url, { waitUntil: 'networkidle', timeout: 90000 }); } catch (e) { console.log('goto', e.message.slice(0, 200)); }
  await pg.waitForTimeout(6000);
  // clica nos primeiros links/abas que pareçam de resultados, para disparar mais pedidos
  for (const sel of ['text=/presidencial/i', 'text=/resultados/i', 'text=/segunda/i']) {
    try { await pg.locator(sel).first().click({ timeout: 3000 }); await pg.waitForTimeout(4000); } catch { /* */ }
  }
  for (const v of vistos.slice(0, 60)) console.log('REQ', v);
  console.log('TEXTO', (await pg.evaluate(() => document.body?.innerText ?? '').catch(() => '')).replace(/\s+/g, ' ').slice(0, 1200));
  await pg.close();
}
await nav.close();
