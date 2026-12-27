/**
 * Zonas do estado completas (ADR 0073): as áreas das zonas seguem as divisas de hoje, então a cidade com resultado por zona
 * mas sem nenhuma zona desenhada (ex.: Santana de Parnaíba em 1994, que votava na zona de Barueri) entra com o contorno do
 * município do ano, e o pedaço da cidade da época que hoje é outro município (sem zona por cima) ganha o contorno da cidade
 * do ano por baixo, pintado como a zona principal dela ("{ibge}~f", com "z" = a zona: votou junto). Usado no mapa do site e
 * na suposição eleitoral.
 */
import type { Malha } from './dados';

type Res = Record<string, { t?: number[] }>;

/** área (em graus², basta para comparar) de um polígono ou multipolígono */
function areaGeo(g: GeoJSON.Geometry | null) {
  const pols = !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  let s = 0;
  for (const pol of pols) pol.forEach((anel, i) => {
    let a = 0;
    for (let k = 0, j = anel.length - 1; k < anel.length; j = k++) a += (anel[j][0] - anel[k][0]) * (anel[j][1] + anel[k][1]);
    s += (i ? -1 : 1) * Math.abs(a / 2);
  });
  return s;
}

/** z: a malha de zonas (municipios = zonas, linhas = municípios do ano); r: o resultado por zona ("{ibge}-{zona}") */
export function completarZonas(z0: Malha, r: Res): Malha {
  // cidade desenhada por zona, mas sem resultado por zona neste cargo (só a cidade inteira, «ibge-0»): sai o desenho das
  // zonas e a cidade entra inteira (ADR 0110; 1994, Governador fora da Grande São Paulo e de Santa Catarina)
  const comZona = new Set<string>();
  for (const f of z0.municipios.features) if (String(f.id) in r) comZona.add(String((f.properties as { ibge?: string } | null)?.ibge));
  const sem = z0.municipios.features.filter((f) => !comZona.has(String((f.properties as { ibge?: string } | null)?.ibge)) && `${(f.properties as { ibge?: string } | null)?.ibge}-0` in r);
  const z = sem.length ? { ...z0, municipios: { ...z0.municipios, features: z0.municipios.features.filter((f) => !sem.includes(f)) } } : z0;
  const base = z.linhas;
  const desenhadas = new Set(z.municipios.features.map((f) => String(f.id)));
  const ibgeDe = (f: GeoJSON.Feature) => String((f.properties as { ibge?: string } | null)?.ibge);
  const votosDe = (k: string) => r[k]?.t?.[1] ?? 0;
  const chavesDe = new Map<string, string[]>();
  for (const k of Object.keys(r)) { const m = /^(\d{7})-(\d+)$/.exec(k); if (m) chavesDe.set(m[1], [...(chavesDe.get(m[1]) ?? []), k]); }
  const principal = (ib: string) => (chavesDe.get(ib) ?? []).slice().sort((a, b) => votosDe(b) - votosDe(a))[0];
  const areaZonas = new Map<string, number>();
  for (const f of z.municipios.features) areaZonas.set(ibgeDe(f), (areaZonas.get(ibgeDe(f)) ?? 0) + areaGeo(f.geometry));
  const extra: GeoJSON.Feature[] = [], baixo: GeoJSON.Feature[] = [];
  for (const f of base.features) {
    const ib = String(f.id), k = principal(ib);
    if (!k) continue;
    // sem o "z" (votou junto) da malha municipal: aqui a cidade tem o resultado da própria zona
    const { z: _junto, ...resto } = (f.properties ?? {}) as Record<string, unknown>;
    void _junto;
    const az = areaZonas.get(ib) ?? 0;
    if (!az) {
      if (!desenhadas.has(k)) extra.push({ ...f, id: k, properties: { ...resto, id: k, ibge: ib, zona: k.split('-')[1], cidadeInteira: true } });
    } else if (az < areaGeo(f.geometry) * 0.985) {
      baixo.push({ ...f, id: `${ib}~f`, properties: { ...resto, id: `${ib}~f`, ibge: ib, z: k, fundoCidade: true } });
    }
  }
  if (!extra.length && !baixo.length) return z;
  return { ...z, municipios: { ...z.municipios, features: [...baixo, ...z.municipios.features, ...extra] } };
}
