import sharp from "sharp";

export type Rect = { x: number; y: number; w: number; h: number };
export function rect(s: string | null): Rect | null {
  if (!s || !/^\d{1,5},\d{1,5},\d{1,5},\d{1,5}$/.test(s)) return null;
  const [x, y, w, h] = s.split(",").map(Number) as [number, number, number, number];
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}

/** Výřez obrázku z textového přepisu ([[obrázek …]]): ?c=x,y,w,h&m=x,y,w,h;… (m = bílé masky, souřadnice originálu). */
export async function cropPng(file: Uint8Array, c: Rect, masks: Rect[]): Promise<Uint8Array<ArrayBuffer> | null> {
  const img = sharp(file, { failOn: "error" });
  const { width = 0, height = 0 } = await img.metadata();
  const left = Math.min(c.x, width - 1), top = Math.min(c.y, height - 1);
  const w = Math.min(c.w, width - left), h = Math.min(c.h, height - top);
  if (w <= 0 || h <= 0) return null;
  const white = masks.map((m) => {
    const mx = Math.max(0, Math.min(m.x, width)), my = Math.max(0, Math.min(m.y, height));
    const mw = Math.min(m.w, width - mx), mh = Math.min(m.h, height - my);
    return mw > 0 && mh > 0 ? { input: { create: { width: mw, height: mh, channels: 3 as const, background: "#ffffff" } }, left: mx, top: my } : null;
  }).filter((x): x is NonNullable<typeof x> => !!x);
  const base = white.length ? sharp(await img.composite(white).png().toBuffer()) : img;
  return new Uint8Array(await base.extract({ left, top, width: w, height: h }).png().toBuffer());
}
