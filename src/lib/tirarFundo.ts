/** Tira o fundo da foto do candidato no próprio navegador (ADR 0073): segmentação de pessoa do MediaPipe (selfie
 * multiclasse: cabelo, rosto, corpo e roupa ficam; o resto vira transparente). A biblioteca (servida pelo próprio site, em
 * public/mediapipe, por causa da política de segurança) e o modelo (do Google) só são baixados quando a pessoa pede; a foto
 * não sai do computador. */
const VERSAO = '1.5.0';
const BASE = `/mediapipe/${VERSAO}`;
const MODELO = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite';
const MAX = 1600;

type Segmentador = { segment: (img: HTMLCanvasElement) => { confidenceMasks?: { width: number; height: number; getAsFloat32Array: () => Float32Array }[]; close?: () => void } };
let promessa: Promise<Segmentador> | null = null;
function segmentador(): Promise<Segmentador> {
  if (!promessa) {
    promessa = (async () => {
      const v = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${BASE}/vision_bundle.mjs`);
      const arquivos = await v.FilesetResolver.forVisionTasks(`${BASE}/wasm`);
      return v.ImageSegmenter.createFromOptions(arquivos, {
        baseOptions: { modelAssetPath: MODELO, delegate: 'CPU' }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false,
      });
    })();
    promessa.catch(() => { promessa = null; });
  }
  return promessa;
}

export async function tirarFundo(img: HTMLImageElement | HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const w0 = img instanceof HTMLImageElement ? img.naturalWidth : img.width, h0 = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const s = Math.min(1, MAX / Math.max(w0, h0));
  const c = document.createElement('canvas');
  c.width = Math.round(w0 * s); c.height = Math.round(h0 * s);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, c.width, c.height);
  const seg = await segmentador();
  const r = seg.segment(c);
  const m = r.confidenceMasks?.[0];
  if (!m) { r.close?.(); throw new Error('sem máscara'); }
  const fundo = m.getAsFloat32Array(), mw = m.width, mh = m.height;
  const px = g.getImageData(0, 0, c.width, c.height);
  for (let y = 0; y < c.height; y++) {
    // máscara pode vir em outra resolução: amostra bilinear
    const fy = Math.min(mh - 1, (y + 0.5) * mh / c.height - 0.5), y0 = Math.max(0, Math.floor(fy)), y1 = Math.min(mh - 1, y0 + 1), ty = Math.max(0, fy - y0);
    for (let x = 0; x < c.width; x++) {
      const fx = Math.min(mw - 1, (x + 0.5) * mw / c.width - 0.5), x0 = Math.max(0, Math.floor(fx)), x1 = Math.min(mw - 1, x0 + 1), tx = Math.max(0, fx - x0);
      const b = (fundo[y0 * mw + x0] * (1 - tx) + fundo[y0 * mw + x1] * tx) * (1 - ty) + (fundo[y1 * mw + x0] * (1 - tx) + fundo[y1 * mw + x1] * tx) * ty;
      // borda suave: pessoa = 1 - fundo, com rampa entre 0,25 e 0,75
      const p = Math.min(1, Math.max(0, ((1 - b) - 0.25) / 0.5));
      const i = (y * c.width + x) * 4 + 3;
      px.data[i] = Math.round(px.data[i] * p * p * (3 - 2 * p));
    }
  }
  r.close?.();
  g.putImageData(px, 0, 0);
  return c;
}
