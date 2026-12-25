/** Diagrama em arco (hemiciclo), como o «arch-style diagram» do parliamentdiagram (ADR 0091): as cadeiras em fileiras
 * concêntricas de meio círculo, cada fileira com cadeiras proporcionais ao seu raio, e os grupos pintados da esquerda
 * para a direita pela ordem do ângulo. Coordenadas num quadro de 2 × 1 (centro em (1, 1), raio externo 1). */
export interface Cadeira { x: number; y: number; r: number; grupo: number }

export function arco(totais: number[]): Cadeira[] {
  const n = totais.reduce((a, b) => a + b, 0);
  if (!n) return [];
  const R0 = 0.35; // raio da fileira de dentro (o vão do meio)
  // menor número de fileiras em que as cadeiras cabem sem se encostar
  let filas = 1, por: number[] = [], raio = 0;
  for (; filas < 60; filas++) {
    raio = (1 - R0) / (2 * filas); // raio de cada cadeira (a fileira tem a largura de um diâmetro)
    const raios = Array.from({ length: filas }, (_, i) => R0 + raio + ((1 - R0 - 2 * raio) * i) / Math.max(1, filas - 1));
    const cabe = raios.map((r) => Math.floor((Math.PI * r) / (2 * raio * 1.05)) + 1);
    if (cabe.reduce((a, b) => a + b, 0) < n) continue;
    // reparte as n cadeiras proporcionalmente ao raio (maiores restos), sem passar do que cabe
    const soma = raios.reduce((a, b) => a + b, 0);
    por = raios.map((r) => Math.floor((n * r) / soma));
    const restos = raios.map((r, i) => [(n * r) / soma - por[i], i] as const).sort((a, b) => b[0] - a[0]);
    for (let k = 0, falta = n - por.reduce((a, b) => a + b, 0); falta > 0; k++) {
      const i = restos[k % filas][1];
      if (por[i] < cabe[i]) { por[i]++; falta--; }
    }
    const cad: { x: number; y: number; r: number; a: number }[] = [];
    raios.forEach((r, i) => {
      const m = por[i];
      for (let j = 0; j < m; j++) {
        const a = m === 1 ? Math.PI / 2 : Math.PI - (Math.PI * j) / (m - 1); // da esquerda (π) para a direita (0)
        cad.push({ x: 1 + r * Math.cos(a), y: 1 - r * Math.sin(a), r: raio * 0.9, a });
      }
    });
    cad.sort((p, q) => q.a - p.a || Math.hypot(p.x - 1, p.y - 1) - Math.hypot(q.x - 1, q.y - 1));
    const grupoDe: number[] = [];
    totais.forEach((t, g) => { for (let k = 0; k < t; k++) grupoDe.push(g); });
    return cad.map((c, k) => ({ x: c.x, y: c.y, r: c.r, grupo: grupoDe[k] }));
  }
  return [];
}
