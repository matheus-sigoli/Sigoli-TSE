/**
 * Duas versões do mesmo mapa quando a fonte deixa uma dúvida sobre um candidato (ADR 0128):
 * a segunda tira os votos dele da soma e do mapa (o mesmo efeito de desmarcar o candidato, ADR 0066).
 * Chave: ano:cargo:uf.
 */
export interface Cenario {
  rotulos: [string, string];
  /** id do candidato que sai na segunda versão */
  tirar: string;
  nota: string;
}

export const CENARIOS: Record<string, Cenario> = {
  // Senado de PE em 1947: o partido de Alcedo Coutinho (ED, a Esquerda Democrática, futuro PSB) não está confirmado
  '1947:senador:pe': {
    rotulos: ['PSD, PDC e ED', 'Sem Alcedo Coutinho (ED)'],
    tirar: '_ALCEDOCOUTINHO',
    nota: 'O partido de Alcedo Coutinho (ED, Esquerda Democrática) não está confirmado nas fontes; a segunda versão mostra a eleição sem os votos dele.',
  },
};

export const cenarioDe = (ano: number, cargo: string, abr: string) => CENARIOS[`${ano}:${cargo}:${abr}`] ?? null;
