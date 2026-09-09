export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('IMAGE_LOAD'));
    img.src = src;
  });
}

/** Downscale huge uploads so the canvas + detector stay fast. */
export async function capImage(img: HTMLImageElement, max = 1400): Promise<HTMLImageElement> {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) throw new Error('IMAGE_LOAD');
  if (Math.max(w, h) <= max) return img;
  const scale = max / Math.max(w, h);
  const cw = Math.round(w * scale);
  const ch = Math.round(h * scale);
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  canvas.getContext('2d')!.drawImage(img, 0, 0, cw, ch);
  return loadImage(canvas.toDataURL('image/jpeg', 0.92));
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
