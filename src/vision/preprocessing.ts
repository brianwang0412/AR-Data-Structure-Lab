export type PreprocessMode = 'None' | 'Gamma' | 'CLAHE';
export function luminance(r: number, g: number, b: number) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}
export function gammaLut(gamma = 1.5) {
  return Uint8ClampedArray.from({ length: 256 }, (_, i) => 255 * Math.pow(i / 255, 1 / gamma));
}
// CLAHE on luminance: clipped tile histograms, excess redistributed, bilinear tile interpolation.
export function preprocess(data: Uint8ClampedArray, w: number, h: number, mode: PreprocessMode) {
  if (mode === 'None') return;
  const ys = new Uint8Array(w * h);
  for (let i = 0; i < ys.length; i++)
    ys[i] = luminance(data[4 * i], data[4 * i + 1], data[4 * i + 2]);
  let maps: Float32Array[] = [];
  const nx = 8,
    ny = 8;
  if (mode === 'CLAHE') {
    for (let ty = 0; ty < ny; ty++)
      for (let tx = 0; tx < nx; tx++) {
        const hist = new Uint32Array(256);
        const x0 = Math.floor((tx * w) / nx),
          x1 = Math.floor(((tx + 1) * w) / nx),
          y0 = Math.floor((ty * h) / ny),
          y1 = Math.floor(((ty + 1) * h) / ny);
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) hist[ys[y * w + x]]++;
        const total = (x1 - x0) * (y1 - y0);
        const clip = Math.max(1, Math.floor((total / 256) * 2));
        let extra = 0;
        for (let i = 0; i < 256; i++) {
          extra += Math.max(0, hist[i] - clip);
          hist[i] = Math.min(hist[i], clip);
        }
        const each = Math.floor(extra / 256),
          remain = extra % 256;
        const map = new Float32Array(256);
        let sum = 0;
        for (let i = 0; i < 256; i++) {
          sum += hist[i] + each + (i < remain ? 1 : 0);
          map[i] = (sum * 255) / Math.max(total, 1);
        }
        maps.push(map);
      }
  }
  const lut = gammaLut();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        v = ys[i];
      let value = lut[v];
      if (mode === 'CLAHE') {
        const gx = ((x + 0.5) * nx) / w - 0.5,
          gy = ((y + 0.5) * ny) / h - 0.5,
          fx = gx - Math.floor(gx),
          fy = gy - Math.floor(gy);
        const ix = Math.floor(gx),
          iy = Math.floor(gy);
        const at = (a: number, b: number) =>
          maps[Math.max(0, Math.min(ny - 1, b)) * nx + Math.max(0, Math.min(nx - 1, a))][v];
        value =
          (1 - fy) * ((1 - fx) * at(ix, iy) + fx * at(ix + 1, iy)) +
          fy * ((1 - fx) * at(ix, iy + 1) + fx * at(ix + 1, iy + 1));
      }
      const delta = value - v;
      data[4 * i] += delta;
      data[4 * i + 1] += delta;
      data[4 * i + 2] += delta;
    }
}
export async function loadOpenCv(base: string): Promise<{ api: string; cv: any }> {
  const global = globalThis as any;
  if (!global.cv) {
    const response = await fetch(`${base}opencv/opencv.js`);
    if (!response.ok) throw Error('OpenCV.js 載入失敗');
    const script = await response.text();
    (0, eval)(script);
  }
  const start = performance.now();
  while (performance.now() - start < 20000) {
    const cv = global.cv;
    if (cv?.Mat) {
      const m = new cv.Mat(1, 1, cv.CV_8UC4);
      m.delete();
      return {
        cv,
        api:
          typeof cv.CLAHE === 'function'
            ? 'CLAHE available'
            : 'CLAHE unavailable → TypeScript luminance CLAHE',
      };
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  throw Error('OpenCV 初始化逾時');
}
