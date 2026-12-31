// Fotos dos candidatos a partir da pasta pública do Google Drive (ADR 0093).
// Lê a pasta compartilhada por link (raiz em data/fotos-drive.json), percorre as subpastas («Presidente», …),
// baixa cada imagem «Nome Ano.png», reduz para WebP (mantém a transparência) e grava em public/fotos/<uf ou brasil>/,
// com o índice public/fotos/fotos.json que o gerador de slides usa para pôr a foto de cada candidato sozinho.
// Sem chave de API: a listagem vem da visualização incorporada da pasta (embeddedfolderview) e, se ela falhar,
// da lista guardada em data/fotos-drive.json (atualizada pelo Claude com o conector do Drive).
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const CFG = 'data/fotos-drive.json';
const SAIDA = 'public/fotos';
const ALTURA = 720; // o quadro maior do slide tem 556 px de altura
const EXT = /\.(png|jpe?g|webp|avif|gif|bmp)$/i;
const cfg = JSON.parse(fs.readFileSync(CFG, 'utf8'));

const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// subpasta de estado («Governador - São Paulo»): a sigla da UF, para a foto valer só nesse estado
const UFS = { ac: 'Acre', al: 'Alagoas', ap: 'Amapá', am: 'Amazonas', ba: 'Bahia', ce: 'Ceará', df: 'Distrito Federal', es: 'Espírito Santo',
  go: 'Goiás', ma: 'Maranhão', mt: 'Mato Grosso', ms: 'Mato Grosso do Sul', mg: 'Minas Gerais', pa: 'Pará', pb: 'Paraíba', pr: 'Paraná',
  pe: 'Pernambuco', pi: 'Piauí', rj: 'Rio de Janeiro', rn: 'Rio Grande do Norte', rs: 'Rio Grande do Sul', ro: 'Rondônia', rr: 'Roraima',
  sc: 'Santa Catarina', sp: 'São Paulo', se: 'Sergipe', to: 'Tocantins', gb: 'Guanabara' };
const POR_NOME = Object.entries(UFS).map(([k, v]) => [slug(v), k]).sort((a, b) => b[0].length - a[0].length);
const ufDaPasta = (nome) => { const s = slug(nome); return POR_NOME.find(([n]) => s === n || s.endsWith(`-${n}`))?.[1]; };
const CARGOS = new Set(['presidente', 'vice-presidente', 'governador', 'vice-governador', 'senador', 'prefeito', 'vice-prefeito', 'deputado-federal', 'deputado-estadual']);
// «Governador - São Paulo» também é de cargo: o começo do nome
const cargoDaPasta = (nome) => { const s = slug(nome); return CARGOS.has(s) ? s : [...CARGOS].sort((a, b) => b.length - a.length).find((c) => s.startsWith(`${c}-`)); };
const decodificar = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));

async function pegar(url, tentativas = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { redirect: 'follow' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r;
    } catch (e) {
      if (i >= tentativas) throw new Error(`falhou ${url}: ${e.message}`);
      await new Promise((ok) => setTimeout(ok, 2000 * i));
    }
  }
}

/** lista uma pasta pública: [{id, nome, pasta: bool}] */
async function listar(id) {
  const html = await (await pegar(`https://drive.google.com/embeddedfolderview?id=${id}`)).text();
  const out = [];
  const re = /<div class="flip-entry" id="entry-([\w-]+)"[\s\S]*?<a href="([^"]+)"[\s\S]*?<div class="flip-entry-title">([^<]*)<\/div>/g;
  for (let m; (m = re.exec(html)); ) out.push({ id: m[1], nome: decodificar(m[3]).trim(), pasta: /\/folders\//.test(m[2]) });
  return out;
}

async function listarTudo(raiz) {
  const arquivos = [];
  async function andar(id, caminho, fundo) {
    for (const e of await listar(id)) {
      if (e.pasta) { if (fundo < 3) await andar(e.id, [...caminho, e.nome], fundo + 1); }
      // pasta de estado («São Paulo», «Governador - São Paulo») e/ou de cargo («Senador») em qualquer nível (ADR 0138)
      else if (EXT.test(e.nome)) arquivos.push({ id: e.id, arquivo: e.nome, caminho, pasta: caminho.map(slug).filter(Boolean).join('/'), cargo: caminho.map(cargoDaPasta).find(Boolean), uf: caminho.map(ufDaPasta).find(Boolean) });
    }
  }
  await andar(raiz, [], 0);
  return arquivos;
}

let lista = [];
try { lista = await listarTudo(cfg.raiz); console.log(`pasta do Drive: ${lista.length} imagens`); }
catch (e) { console.log(`não deu para listar a pasta (${e.message}); uso a lista guardada`); }
if (!lista.length) { lista = cfg.arquivos; console.log(`lista guardada: ${lista.length} imagens`); }

// só arquivos «Nome Ano»: «Jair Bolsonaro (2).png» (sem ano) fica de fora
const comAno = lista.filter((f) => /\b(1[89]\d\d|20\d\d)\b/.test(f.arquivo.replace(EXT, '')));
const fora = lista.filter((f) => !comAno.includes(f)).map((f) => f.arquivo);
if (fora.length) console.log(`sem ano no nome, ignorados: ${fora.join(', ')}`);

const indice = [], feitos = new Set();
for (const f of comAno) {
  const base = f.arquivo.replace(EXT, '').trim();
  // lista guardada antiga: «pasta» era só o 1º nível (o cargo)
  const cargo = f.cargo ?? (f.caminho ? undefined : cargoDaPasta(f.pasta || ''));
  // separadas por estado (ADR 0142): /fotos/{uf}/… para as das pastas de estado, /fotos/brasil/… para as nacionais
  // (Presidente, Vice-Presidente); a mesma pessoa no mesmo ano em duas pastas de cargo do estado vira uma foto só
  const rel = `${f.uf ?? 'brasil'}/${slug(base)}.webp`;
  if (feitos.has(rel)) {
    const ja = indice.find((x) => x.src === `/fotos/${rel}`);
    if (ja && ja.cargo !== cargo) delete ja.cargo; // vale para os dois cargos
    console.log(`repetido, fica o primeiro: ${f.arquivo}`); continue;
  }
  try {
    const buf = Buffer.from(await (await pegar(`https://drive.google.com/uc?export=download&id=${f.id}`)).arrayBuffer());
    const img = sharp(buf).rotate();
    const meta = await img.metadata();
    const webp = await img.resize({ height: Math.min(ALTURA, meta.height ?? ALTURA), withoutEnlargement: true }).webp({ quality: 84, alphaQuality: 90, effort: 5 }).toBuffer();
    const destino = path.join(SAIDA, rel);
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    if (!fs.existsSync(destino) || !fs.readFileSync(destino).equals(webp)) fs.writeFileSync(destino, webp);
    feitos.add(rel);
    indice.push({ arquivo: base, ...(cargo ? { cargo } : {}), ...(f.uf ? { uf: f.uf } : {}), src: `/fotos/${rel}` });
  } catch (e) { console.log(`erro em ${f.arquivo}: ${e.message}`); }
}
if (!indice.length) { console.error('nenhuma foto baixada; nada muda'); process.exit(1); }

// apaga as fotos que saíram do Drive
function limpar(rel) {
  for (const e of fs.readdirSync(path.join(SAIDA, rel), { withFileTypes: true })) {
    const r = `${rel}/${e.name}`;
    if (e.isDirectory()) { limpar(r); if (!fs.readdirSync(path.join(SAIDA, r)).length) fs.rmdirSync(path.join(SAIDA, r)); }
    else if (!feitos.has(r)) fs.rmSync(path.join(SAIDA, r));
  }
}
for (const dir of fs.existsSync(SAIDA) ? fs.readdirSync(SAIDA, { withFileTypes: true }) : []) if (dir.isDirectory()) limpar(dir.name);
indice.sort((a, b) => (a.cargo ?? '').localeCompare(b.cargo ?? '') || (a.uf ?? '').localeCompare(b.uf ?? '') || a.arquivo.localeCompare(b.arquivo, 'pt'));
fs.writeFileSync(path.join(SAIDA, 'fotos.json'), JSON.stringify({ v: 1, fotos: indice }));
console.log(`${indice.length} fotos em ${SAIDA}`);
