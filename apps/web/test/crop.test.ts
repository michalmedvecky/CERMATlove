import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { cropPng, rect } from "../src/lib/server/crop";

describe("výřez obrázku z přepisu", () => {
  it("rect přijme jen 4 nezáporná celá čísla s kladnou šířkou a výškou", () => {
    expect(rect("1,2,3,4")).toEqual({ x: 1, y: 2, w: 3, h: 4 });
    for (const bad of ["1,2,3", "1,2,0,4", "-1,2,3,4", "a,b,c,d", "1,2,3,4,5", null]) expect(rect(bad)).toBeNull();
  });
  it("vyřízne, ořízne na hranice obrázku a nabílí masku", async () => {
    const src = await sharp({ create: { width: 40, height: 20, channels: 3, background: "#000000" } }).png().toBuffer();
    const out = await cropPng(new Uint8Array(src), { x: 30, y: 10, w: 100, h: 100 }, [{ x: 30, y: 10, w: 2, h: 2 }]);
    const { data, info } = await sharp(Buffer.from(out!)).raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([10, 10]);
    const px = (x: number, y: number) => [...data.subarray((y * info.width + x) * info.channels, (y * info.width + x) * info.channels + 3)];
    expect(px(0, 0)).toEqual([255, 255, 255]); // maska
    expect(px(5, 5)).toEqual([0, 0, 0]); // zbytek beze změny
  });
  it("výřez za okrajem se přiřízne na poslední sloupec", async () => {
    const src = await sharp({ create: { width: 4, height: 4, channels: 3, background: "#000" } }).png().toBuffer();
    expect(await cropPng(new Uint8Array(src), { x: 4, y: 0, w: 2, h: 2 }, [])).not.toBeNull();
  });
});
