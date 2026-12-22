/** Líder de cada partido nas eleições legislativas (ADR 0068; config/lideres.json): no slide, o nome dele em destaque e o do partido embaixo. */
import lideres from '@config/lideres.json';
const L = lideres as unknown as Record<string, Record<string, Record<string, string>>>;
export function liderDe(pais: string, eleicao: string | number, k: string | null | undefined): string | null {
  if (!k) return null;
  const p = L[pais];
  if (!p) return null;
  const e = p[String(eleicao)] ?? p[String(eleicao).match(/\d{4}/)?.[0] ?? ''];
  return e?.[k] ?? null;
}
