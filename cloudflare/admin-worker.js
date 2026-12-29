// Painel administrativo do Sigoli.TSE (ADR 0122). Worker próprio (sigoli-tse-admin), com o endereço inteiro atrás do
// Cloudflare Access: só os e-mails da política do Access entram. Por segurança, este código também confere o token do
// Access (assinatura, público e validade) e o e-mail dele contra o segredo ADMIN_EMAILS (fora do repositório).
// Lê as visitas e o log no Durable Object do Worker do site (sigoli-tse) e a cobertura dos mapas (admin/cobertura.json,
// gerado por scripts/cobertura.py).
import cobertura from '../admin/cobertura.json';

const permitidos = (env) => String(env.ADMIN_EMAILS || '').toLowerCase().split(/[,;\s]+/).filter(Boolean);

// Confere o token do Access (Cf-Access-Jwt-Assertion): assinatura RS256 com as chaves públicas da equipe do Zero Trust,
// público (AUD da aplicação), emissor e validade. Sem ACCESS_TEAM e ACCESS_AUD (segredos do Worker), ninguém entra:
// o cabeçalho de e-mail sozinho pode ser forjado por quem chama o endereço direto.
const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));
let chaves = null, chavesEm = 0;
async function emailDoToken(req, env) {
  const token = req.headers.get('cf-access-jwt-assertion');
  const time = String(env.ACCESS_TEAM || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!token || !time || !env.ACCESS_AUD) return null;
  const emissor = `https://${time.includes('.') ? time : `${time}.cloudflareaccess.com`}`;
  const [h, p, sig] = token.split('.');
  if (!h || !p || !sig) return null;
  const cab = JSON.parse(new TextDecoder().decode(b64url(h)));
  if (cab.alg !== 'RS256') return null;
  if (!chaves || Date.now() - chavesEm > 3600e3) {
    chaves = (await (await fetch(`${emissor}/cdn-cgi/access/certs`)).json()).keys ?? [];
    chavesEm = Date.now();
  }
  const jwk = chaves.find((k) => k.kid === cab.kid);
  if (!jwk) return null;
  const chave = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', chave, b64url(sig), new TextEncoder().encode(`${h}.${p}`)))) return null;
  const dados = JSON.parse(new TextDecoder().decode(b64url(p)));
  const aud = Array.isArray(dados.aud) ? dados.aud : [dados.aud];
  if (!aud.includes(env.ACCESS_AUD) || dados.iss !== emissor || !(dados.exp * 1000 > Date.now())) return null;
  return String(dados.email || '').toLowerCase() || null;
}
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export default {
  async fetch(req, env) {
    const email = await emailDoToken(req, env).catch(() => null);
    if (!email || !permitidos(env).includes(email))
      return new Response('Acesso restrito ao painel administrativo do Sigoli.TSE.', { status: 403, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const url = new URL(req.url);
    const painel = env.PAINEL.get(env.PAINEL.idFromName('sigoli-tse'));
    if (url.pathname === '/api/resumo') return json(await painel.resumo(Number(url.searchParams.get('dias')) || 30));
    if (url.pathname === '/api/cobertura') return json(cobertura);
    if (url.pathname === '/api/registrar' && req.method === 'POST') {
      const { acao, detalhe } = await req.json().catch(() => ({}));
      if (typeof acao === 'string') await painel.registrar(email, acao.slice(0, 60), String(detalhe ?? '').slice(0, 200));
      return json({ ok: true });
    }
    if (url.pathname === '/' || url.pathname === '/index.html') {
      await painel.registrar(email, 'entrou no painel', req.cf?.country || '');
      return new Response(PAGINA, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY' } });
    }
    return new Response('Não encontrado', { status: 404 });
  },
};

const PAGINA = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Painel · Sigoli.TSE</title>
<style>
:root{--bg:#16181b;--card:#1f2226;--ink:#e8eaed;--mut:#9aa0a6;--line:#30343a;--acc:#22c55e;--warn:#f59e0b;--bad:#ef4444}
*{box-sizing:border-box}body{margin:0;font:15px/1.45 system-ui,sans-serif;background:var(--bg);color:var(--ink)}
header{padding:20px 24px;border-bottom:1px solid var(--line);display:flex;gap:16px;align-items:baseline;flex-wrap:wrap}
h1{margin:0;font-size:22px}h1 b{color:var(--acc)}h2{font-size:17px;margin:0 0 12px}
nav button{background:none;border:0;color:var(--mut);font:inherit;padding:6px 10px;border-radius:6px;cursor:pointer}nav button[aria-pressed=true]{background:var(--card);color:var(--ink)}
main{padding:20px 24px;display:grid;gap:18px}.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}.kpi b{display:block;font-size:26px}.kpi span{color:var(--mut);font-size:13px}
table{border-collapse:collapse;width:100%;font-size:13.5px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}th{color:var(--mut);font-weight:500;position:sticky;top:0;background:var(--card)}
td.n{text-align:right;font-variant-numeric:tabular-nums}.rol{max-height:520px;overflow:auto}
.barras{display:flex;align-items:flex-end;gap:2px;height:120px}.barras i{flex:1;background:var(--acc);border-radius:2px 2px 0 0;min-height:1px}
.filtros{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}select,input{font:inherit;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:6px;padding:6px 8px}
.tag{display:inline-block;padding:1px 7px;border-radius:99px;font-size:12px}.ok{background:#14532d;color:#bbf7d0}.pa{background:#78350f;color:#fde68a}.to{background:#3f3f46;color:#e4e4e7}
.mut{color:var(--mut);font-size:13px}
</style></head><body>
<header><h1>Sigoli<b>.TSE</b> · painel</h1><nav><button data-v="visitas" aria-pressed="true">Visitas</button><button data-v="cobertura">Mapas</button><button data-v="log">Log</button></nav><span class="mut" id="quem"></span></header>
<main id="m"></main>
<script>
const $=(s)=>document.querySelector(s);const fmt=(n)=>Number(n||0).toLocaleString('pt-BR');const esc=(s)=>String(s??'').replace(/[&<>"]/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let R=null,C=null,vista='visitas';
async function carregar(){[R,C]=await Promise.all([fetch('/api/resumo?dias=60').then(r=>r.json()),fetch('/api/cobertura').then(r=>r.json())]);desenhar();}
function visitas(){const d=R.porDia,max=Math.max(1,...d.map(x=>x.n)),soma=d.reduce((a,x)=>a+x.n,0);
return '<section class="card"><div class="kpis"><div class="kpi"><b>'+fmt(R.total)+'</b><span>visitas desde o início</span></div><div class="kpi"><b>'+fmt(soma)+'</b><span>nos últimos 60 dias</span></div><div class="kpi"><b>'+fmt(d.length?d[d.length-1].n:0)+'</b><span>hoje ('+esc(d.length?d[d.length-1].dia:'')+')</span></div></div></section>'
+'<section class="card"><h2>Por dia</h2><div class="barras">'+d.map(x=>'<i title="'+esc(x.dia)+': '+fmt(x.n)+'" style="height:'+(100*x.n/max)+'%"></i>').join('')+'</div></section>'
+'<section class="card"><h2>Páginas mais vistas (60 dias)</h2><div class="rol"><table><tr><th>Página</th><th>Visitas</th></tr>'+R.paginas.map(x=>'<tr><td><a style="color:inherit" href="https://sigoli-tse.dev-matheussigoli.workers.dev'+esc(x.pagina)+'" target="_blank" rel="noopener">'+esc(x.pagina)+'</a></td><td class="n">'+fmt(x.n)+'</td></tr>').join('')+'</table></div></section>'
+'<section class="card"><h2>Países (60 dias)</h2><table><tr><th>País</th><th>Visitas</th></tr>'+R.paises.map(x=>'<tr><td>'+esc(x.pais)+'</td><td class="n">'+fmt(x.n)+'</td></tr>').join('')+'</table></section>';}
const st=(e)=>e[9]?'<span class="tag to">só o total</span>':e[5]?'<span class="tag pa">parcial ('+fmt(e[5])+')</span>':e[4]?'<span class="tag ok">completo</span>':'<span class="tag to">vazio</span>';
let f={ano:'',cargo:'',uf:'',st:''};
function cobertura(){const E=C.e;const anos=[...new Set(E.map(e=>e[0]))].sort((a,b)=>b-a),cargos=[...new Set(E.map(e=>e[1]))].sort(),ufs=[...new Set(E.map(e=>e[3]))].sort();
const cls=(e)=>e[9]?'to':e[5]?'pa':e[4]?'ok':'vz';
const L=E.filter(e=>(!f.ano||e[0]==f.ano)&&(!f.cargo||e[1]==f.cargo)&&(!f.uf||e[3]==f.uf)&&(!f.st||cls(e)==f.st));
const cont={ok:0,pa:0,to:0,vz:0};L.forEach(e=>cont[cls(e)]++);
const sel=(k,vs,t)=>'<select data-f="'+k+'"><option value="">'+t+'</option>'+vs.map(v=>'<option'+(String(f[k])===String(v)?' selected':'')+'>'+esc(v)+'</option>').join('')+'</select>';
return '<section class="card"><div class="kpis"><div class="kpi"><b>'+fmt(cont.ok)+'</b><span>estados completos (cargo e turno)</span></div><div class="kpi"><b>'+fmt(cont.pa)+'</b><span>parciais</span></div><div class="kpi"><b>'+fmt(cont.to)+'</b><span>só o total do estado</span></div><div class="kpi"><b>'+fmt(L.reduce((a,e)=>a+e[10],0))+'</b><span>cidades detalhadas</span></div></div><p class="mut">Gerado em '+esc(C.gerado)+' (scripts/cobertura.py).</p></section>'
+'<section class="card"><div class="filtros">'+sel('ano',anos,'Todos os anos')+sel('cargo',cargos,'Todos os cargos')+sel('uf',ufs,'Todas as UFs')+'<select data-f="st"><option value="">Todas as situações</option><option value="ok"'+(f.st==='ok'?' selected':'')+'>Completos</option><option value="pa"'+(f.st==='pa'?' selected':'')+'>Parciais</option><option value="to"'+(f.st==='to'?' selected':'')+'>Só o total</option></select></div>'
+'<div class="rol"><table><tr><th>Ano</th><th>Cargo</th><th>Turno</th><th>UF</th><th>Situação</th><th>Municípios com votos</th><th>Zonas</th><th>Bairros</th><th>Locais</th><th>Cidades detalhadas</th></tr>'
+L.sort((a,b)=>b[0]-a[0]||a[1].localeCompare(b[1])||a[2]-b[2]||a[3].localeCompare(b[3])).slice(0,1500).map(e=>'<tr><td>'+e[0]+'</td><td>'+esc(e[1])+'</td><td>'+e[2]+'º</td><td>'+e[3].toUpperCase()+'</td><td>'+st(e)+'</td><td class="n">'+fmt(e[4])+'</td><td>'+(e[6]?'✓':'')+'</td><td>'+(e[7]?'✓':'')+'</td><td>'+(e[8]?'✓':'')+'</td><td class="n">'+(e[10]?fmt(e[10]):'')+'</td></tr>').join('')+'</table></div></section>';}
function log(){return '<section class="card"><h2>Log do painel</h2><div class="rol"><table><tr><th>Quando</th><th>Quem</th><th>O quê</th><th></th></tr>'+R.log.map(x=>'<tr><td>'+esc(new Date(x.quando).toLocaleString('pt-BR'))+'</td><td>'+esc(x.email)+'</td><td>'+esc(x.acao)+'</td><td class="mut">'+esc(x.detalhe)+'</td></tr>').join('')+'</table></div></section>';}
function desenhar(){$('#m').innerHTML=vista==='visitas'?visitas():vista==='cobertura'?cobertura():log();
document.querySelectorAll('[data-f]').forEach(s=>s.onchange=()=>{f[s.dataset.f]=s.value;desenhar();});}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{vista=b.dataset.v;document.querySelectorAll('nav button').forEach(x=>x.setAttribute('aria-pressed',x===b));desenhar();
fetch('/api/registrar',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({acao:'abriu '+vista})}).catch(()=>{});});
carregar().catch(()=>{$('#m').textContent='Não deu para carregar o painel.';});
</script></body></html>`;
