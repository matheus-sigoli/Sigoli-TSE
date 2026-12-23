/** Mapa menor do slide (ADR 0073): o mapa guardado pelo menu «Baixar» fica aqui enquanto a pessoa navega para outro nível
 * (estados, zonas, locais…); o slide aberto depois mostra o mapa da tela grande e este pequeno ao lado. */
export interface MapaSvg { svg: string; w: number; h: number; rotulo?: string }
let guardado: MapaSvg | null = null;
const ouvintes = new Set<() => void>();
export const mapaMenor = () => guardado;
export function guardarMapaMenor(m: MapaSvg | null) { guardado = m; ouvintes.forEach((f) => f()); }
export function ouvirMapaMenor(f: () => void) { ouvintes.add(f); return () => { ouvintes.delete(f); }; }
