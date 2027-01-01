/** Pasta de fotos dos candidatos (ADR 0092): o usuário aponta uma pasta do computador (por exemplo, a do Google Drive
 * sincronizada pelo «Google Drive para computador») com arquivos «{Nome do candidato} {ano}.png» — «Lula 2022.png»,
 * «Lula 1989.jpg» — e o slide põe sozinho a foto de cada candidato, a do ano da eleição (ou a mais próxima antes dele).
 * As fotos não saem do computador: o site só lê a pasta no navegador. No Chrome/Edge a pasta fica lembrada (o
 * navegador pede licença de novo a cada visita); nos outros, escolhe-se a pasta a cada vez. */

/** cargo: a subpasta da foto («Presidente», «Governador», «Vice-Presidente»…), em slug; sem subpasta, vale para todos */
export interface ArquivoFoto { arquivo: string; tokens: string[]; ano: number | null; cargo?: string; uf?: string; /** foto nacional do acervo (Presidente/Vice): estado de origem da pessoa, se só concorreu em um (ADR 0144) */ casa?: string | null; abrir: () => Promise<File>; /** endereço da foto no site (acervo) */ src?: string; /** foto do TSE (CC-BY): só vale sem foto do Drive e pede o crédito (ADR 0145) */ credito?: string }
/** subpasta de estado («Governador - São Paulo», «São Paulo»): a sigla da UF */
const UF_NOME: Record<string, string> = Object.fromEntries(Object.entries({
  ac: 'Acre', al: 'Alagoas', ap: 'Amapá', am: 'Amazonas', ba: 'Bahia', ce: 'Ceará', df: 'Distrito Federal', es: 'Espírito Santo',
  go: 'Goiás', ma: 'Maranhão', mt: 'Mato Grosso', ms: 'Mato Grosso do Sul', mg: 'Minas Gerais', pa: 'Pará', pb: 'Paraíba',
  pr: 'Paraná', pe: 'Pernambuco', pi: 'Piauí', rj: 'Rio de Janeiro', rn: 'Rio Grande do Norte', rs: 'Rio Grande do Sul',
  ro: 'Rondônia', rr: 'Roraima', sc: 'Santa Catarina', sp: 'São Paulo', se: 'Sergipe', to: 'Tocantins', gb: 'Guanabara',
}).map(([k, v]) => [v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-'), k]));
export const ufDaPasta = (pasta?: string) => { if (!pasta) return undefined; const s = slugCargo(pasta); const k = Object.keys(UF_NOME).sort((a, b) => b.length - a.length).find((n) => s === n || s.endsWith(`-${n}`)); return k ? UF_NOME[k] : undefined; };

export const slugCargo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const CARGOS_PASTA = new Set(['presidente', 'vice-presidente', 'governador', 'vice-governador', 'senador', 'prefeito', 'vice-prefeito', 'deputado-federal', 'deputado-estadual']);
/** a subpasta só conta como cargo se for o nome de um cargo (uma pasta «Lula» com as fotos dele não é cargo) */
const cargoDaPasta = (pasta?: string) => { const c = pasta ? slugCargo(pasta) : ''; return CARGOS_PASTA.has(c) ? c : undefined; };

const EXT = /\.(png|jpe?g|webp|avif|gif|bmp)$/i;
export const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();

function ler(arquivo: string, abrir: () => Promise<File>, pasta?: string, uf?: string): ArquivoFoto | null {
  if (!EXT.test(arquivo)) return null;
  const base = normalizar(arquivo.replace(EXT, ''));
  const m = base.match(/\b(1[89]\d\d|20\d\d)\b(?!.*\b(1[89]\d\d|20\d\d)\b)/);
  const ano = m ? Number(m[1]) : null;
  const tokens = (m ? base.replace(m[0], ' ') : base).split(' ').filter((t) => t && !/^\d+$/.test(t));
  return tokens.length ? { arquivo, tokens, ano, cargo: cargoDaPasta(pasta), uf, abrir } : null;
}

/** lista da pasta escolhida pelo <input webkitdirectory> */
export const daLista = (files: FileList | File[]) => [...files].map((f) => { const partes = (f as File & { webkitRelativePath?: string }).webkitRelativePath?.split('/').slice(1, -1) ?? []; return ler(f.name, async () => f, partes.find((p) => cargoDaPasta(p)), partes.map(ufDaPasta).find(Boolean)); }).filter((x): x is ArquivoFoto => !!x);

type Pasta = FileSystemDirectoryHandle & { values(): AsyncIterable<FileSystemHandle>; queryPermission?(o: object): Promise<string>; requestPermission?(o: object): Promise<string> };
/** lista da pasta aberta pelo seletor do Chrome/Edge (com as subpastas: «Lula/Lula 2022.png») */
export async function daPasta(p: Pasta, fundo = 0, cargo?: string, uf?: string): Promise<ArquivoFoto[]> {
  const out: ArquivoFoto[] = [];
  for await (const h of p.values()) {
    if (h.kind === 'file') { const f = h as FileSystemFileHandle; const x = ler(f.name, () => f.getFile(), cargo, uf); if (x) out.push(x); }
    else if (fundo < 3) out.push(...(await daPasta(h as Pasta, fundo + 1, cargoDaPasta(h.name) ?? cargo, ufDaPasta(h.name) ?? uf)));
  }
  return out;
}

/** a foto do candidato: o nome do arquivo tem de caber no nome dele (ou o contrário: «LULA» em «LUIZ INÁCIO LULA DA
 * SILVA»); entre as do mesmo nome, a do ano da eleição, senão a mais recente antes dele, senão a mais próxima depois.
 * Separação por estado, não por cargo (ADR 0138): a foto de uma subpasta de estado só vale nesse estado; a foto de outro
 * cargo (Milton Campos de Vice-Presidente no Governo de Minas; o governador que depois foi senador) também vale, mas só
 * com o nome do arquivo (nome e sobrenome) inteiro no do candidato, e perde para a da subpasta do cargo certo. */
/** «Artur Bernardes Filho» não é «Artur Bernardes» */
const SUFIXOS = new Set(['FILHO', 'NETO', 'JUNIOR', 'JR', 'SOBRINHO', 'SEGUNDO']);
const naOrdem = (a: string[], b: string[]) => { let i = 0; for (const x of b) if (x === a[i]) i++; return i === a.length; };
export function acharFoto(lista: ArquivoFoto[], nomes: string[], ano: number, cargo?: string, uf?: string): ArquivoFoto | null {
  const cands = nomes.map((n) => normalizar(n).split(' ').filter(Boolean)).filter((t) => t.length);
  let melhor: { f: ArquivoFoto; p: number } | null = null;
  for (const f of lista) {
    // foto de subpasta de estado: só no estado dela
    if (uf && f.uf && f.uf !== uf) continue;
    // foto nacional do acervo numa eleição estadual: só a de quem é do estado (Milton Campos em MG; o Alvaro Dias do PR
    // não vale no RN, onde há outro Álvaro Dias) — ADR 0144
    if (uf && uf !== 'br' && f.casa !== undefined && !f.uf && cargo !== 'presidente' && cargo !== 'vice-presidente' && f.casa !== uf) continue;
    const outroCargo = !!(cargo && f.cargo && f.cargo !== cargo);
    let casa = 0, inteiro = false;
    for (const t of cands) {
      const dentro = f.tokens.every((x) => t.includes(x)), contem = t.every((x) => f.tokens.includes(x));
      if (dentro && contem) casa = Math.max(casa, 3); else if (dentro || contem) casa = Math.max(casa, 2);
      // «Milton Campos» em «MILTON SOARES CAMPOS»: nome e sobrenome do arquivo inteiros e na ordem no nome do candidato
      // e começando igual («José Bonifácio» não vale para «Bonifácio José Tamm de Andrada», «Rodrigues Alves» para
      // «Virgílio Rodrigues Alves»)
      if (dentro && f.tokens.length >= 2 && f.tokens[0] === t[0] && naOrdem(f.tokens, t) && !t.some((x) => SUFIXOS.has(x) && !f.tokens.includes(x))) inteiro = true;
    }
    // foto de outro cargo: só com o nome inteiro e de até 30 anos de distância (homônimos de outra época)
    // mais de 30 anos de distância é outra pessoa com o mesmo nome (Israel Pinheiro de 1965 e o de 1998; «Gabriel» de 2026
    // e Gabriel Passos de 1950)
    if (!casa || (f.ano !== null && Math.abs(f.ano - ano) > 30) || (outroCargo && !inteiro)) continue;
    const dist = f.ano === null ? 500 : f.ano === ano ? 0 : f.ano < ano ? ano - f.ano : 1000 + f.ano - ano;
    // a do cargo certo (ou sem cargo) sempre ganha da de outro cargo
    // a do TSE (candidatos menores, ADR 0145) só quando não há nenhuma do Drive
    const p = (outroCargo ? 0 : 100000) + casa * 10000 - dist + (uf && f.uf === uf ? 2000 : 0) - (f.credito ? 1000000 : 0);
    if (!melhor || p > melhor.p) melhor = { f, p };
  }
  return melhor?.f ?? null;
}

/** acervo do site (ADR 0093): as fotos da pasta do Google Drive do projeto, copiadas para /fotos pelo GitHub Actions */
let acervo: Promise<ArquivoFoto[]> | null = null;
type Indice = { credito?: string; fotos: { arquivo: string; src: string; cargo?: string; uf?: string; casa?: string }[] };
const lerIndice = (url: string) => fetch(url)
  .then((r) => (r.ok ? r.json() : { fotos: [] }))
  .then((j: Indice) => j.fotos
    .map((f) => { const x = ler(`${f.arquivo}.webp`, async () => new File([await (await fetch(f.src)).blob()], `${f.arquivo}.webp`, { type: 'image/webp' }), f.cargo, f.uf); return x ? { ...x, src: f.src, ...(f.uf ? {} : { casa: f.casa ?? null }), ...(j.credito ? { credito: j.credito } : {}) } as ArquivoFoto : null; })
    .filter((x): x is ArquivoFoto => !!x))
  .catch(() => [] as ArquivoFoto[]);
/** o acervo do Drive e as fotos dos candidatos menores do TSE (ADR 0145) */
export function daAcervo(): Promise<ArquivoFoto[]> {
  acervo ??= Promise.all([lerIndice('/fotos/fotos.json'), lerIndice('/fotos-tse/fotos.json')]).then(([a, b]) => [...a, ...b]);
  return acervo;
}

// a pasta escolhida no Chrome/Edge fica guardada no IndexedDB (só o «atalho»; as fotos continuam no computador)
const BANCO = 'sigoli-fotos', LOJA = 'pasta';
function banco(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}
export async function guardarPasta(p: FileSystemDirectoryHandle | null) {
  try { const db = await banco(); const tx = db.transaction(LOJA, 'readwrite'); if (p) tx.objectStore(LOJA).put(p, 'fotos'); else tx.objectStore(LOJA).delete('fotos'); } catch { /* sem IndexedDB: escolhe de novo */ }
}
export async function pastaGuardada(): Promise<Pasta | null> {
  try {
    const db = await banco();
    return await new Promise((ok) => { const r = db.transaction(LOJA).objectStore(LOJA).get('fotos'); r.onsuccess = () => ok((r.result as Pasta) ?? null); r.onerror = () => ok(null); });
  } catch { return null; }
}
export const temSeletorDePasta = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window;
export async function abrirSeletor(): Promise<Pasta | null> {
  try { return await (window as unknown as { showDirectoryPicker(o: object): Promise<Pasta> }).showDirectoryPicker({ id: 'sigoli-fotos', mode: 'read' }); } catch { return null; }
}
export async function licenca(p: Pasta, pedir: boolean): Promise<boolean> {
  const o = { mode: 'read' };
  if ((await p.queryPermission?.(o)) === 'granted') return true;
  return pedir ? (await p.requestPermission?.(o)) === 'granted' : false;
}
export type { Pasta };
