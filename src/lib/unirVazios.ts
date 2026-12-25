/** Bairros sem local de votação (ADR 0089): cada um junta-se ao vizinho com resultado com quem divide a maior divisa,
 * em ondas (um bairro vazio cercado de vazios espera os vizinhos ganharem par). O vizinho é achado pelos vértices em
 * comum: as áreas da mesma malha dividem os pontos exatos da divisa. Devolve {bairro vazio: bairro com resultado}. */
type Feicao = GeoJSON.Feature<GeoJSON.Geometry | null>;

function vertices(g: GeoJSON.Geometry | null): string[] {
  if (!g) return [];
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  const out: string[] = [];
  for (const p of polys) for (const anel of p) for (const [x, y] of anel) out.push(`${x.toFixed(6)},${y.toFixed(6)}`);
  return out;
}

export function unirVazios(feicoes: Feicao[], comResultado: Set<string>): Map<string, string> {
  const ids = feicoes.map((f) => String(f.id));
  const vazios = ids.filter((id) => !comResultado.has(id));
  if (!vazios.length) return new Map();
  // vértice → áreas que o usam
  const porVertice = new Map<string, number[]>();
  feicoes.forEach((f, i) => { for (const v of new Set(vertices(f.geometry))) { const l = porVertice.get(v); if (l) l.push(i); else porVertice.set(v, [i]); } });
  // divisa (vértices em comum) de cada área vazia com cada vizinha
  const divisa = new Map<number, Map<number, number>>();
  const idx = new Map(ids.map((id, i) => [id, i]));
  const vaziosIdx = new Set(vazios.map((id) => idx.get(id)!));
  for (const l of porVertice.values()) {
    if (l.length < 2) continue;
    for (const a of l) if (vaziosIdx.has(a)) {
      const m = divisa.get(a) ?? new Map<number, number>();
      for (const b of l) if (b !== a) m.set(b, (m.get(b) ?? 0) + 1);
      divisa.set(a, m);
    }
  }
  const sede = new Map<number, number>(); // vazio → área com resultado
  const temCor = (i: number) => comResultado.has(ids[i]) || sede.has(i);
  for (let onda = 0; onda < 50; onda++) {
    const novos: [number, number][] = [];
    for (const a of vaziosIdx) {
      if (sede.has(a)) continue;
      let melhor = -1, maior = 0;
      for (const [b, n] of divisa.get(a) ?? []) if (temCor(b) && n > maior) { maior = n; melhor = b; }
      if (melhor >= 0) novos.push([a, sede.get(melhor) ?? melhor]);
    }
    if (!novos.length) break;
    for (const [a, b] of novos) sede.set(a, b);
  }
  return new Map([...sede].map(([a, b]) => [ids[a], ids[b]]));
}
