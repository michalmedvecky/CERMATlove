import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { inlineText, parseInline, parseTranscript, type Block, type Inline } from "../src/transcript";

describe("parseInline", () => {
  it("vnořené tučné, podtržení a kurzíva", () => {
    expect(parseInline("**Ve __třetí části__ je výraz *se*.**")).toEqual([
      { t: "b", c: [{ t: "text", v: "Ve " }, { t: "u", c: [{ t: "text", v: "třetí části" }] }, { t: "text", v: " je výraz " }, { t: "i", c: [{ t: "text", v: "se" }] }, { t: "text", v: "." }] },
    ]);
  });
  it("tučná kurzíva ***x*** a escapovaná hvězdička", () => {
    expect(parseInline("***Jakoby*** (\\*\\*\\*\\*\\*)")).toEqual([
      { t: "b", c: [{ t: "i", c: [{ t: "text", v: "Jakoby" }] }] }, { t: "text", v: " (*****)" },
    ]);
  });
  it("zlomky (i vnořené), odmocnina a horní index", () => {
    const n = parseInline("\\frac{\\frac{25}{28} · 2}{*d* + 4} = \\sqrt{1,3^{2}}");
    expect(n[0]).toMatchObject({ t: "frac", num: [{ t: "frac" }, { t: "text", v: " · 2" }], den: [{ t: "i" }, { t: "text", v: " + 4" }] });
    expect(inlineText(n)).toBe("25/28 · 2/d + 4 = √(1,3^2)");
  });
  it("neuzavřená značka text neztratí", () => {
    expect(inlineText(parseInline("**pozor"))).toBe("pozor");
  });
});

describe("parseTranscript", () => {
  const md = [
    "# VÝCHOZÍ TEXT K ÚLOHÁM 1–3", "", "(**1**) První odstavec", "druhý řádek.", "", "::: verse", "verš 1", "verš 2", "", "verš 3", ":::",
    "", "- a", "- b", "", "^ ^{1} poznámka", "", "~ (*Autor*)", "", "[[obrázek 10,20,300,40 ! 10,20,5,5 | graf]]", "",
    "**Otázka?**", "", "A) první", "B) *druhá*", "", "7.2 kolik žáků", "",
  ].join("\n");
  const b = parseTranscript(md);
  it("rozpozná všechny typy bloků v pořadí", () => {
    expect(b.map((x) => x.t)).toEqual(["h", "p", "verse", "ul", "note", "source", "figure", "p", "option", "option", "p"]);
  });
  it("odstavec drží zalomení, verše sloky, obrázek výřez a masky", () => {
    expect(inlineText((b[1] as any).c)).toBe("(1) První odstavec\ndruhý řádek.");
    expect((b[2] as any).stanzas.map((s: Inline[][]) => s.length)).toEqual([2, 1]);
    expect(b[6]).toEqual({ t: "figure", crop: { x: 10, y: 20, w: 300, h: 40 }, masks: [{ x: 10, y: 20, w: 5, h: 5 }], alt: "graf" });
    expect(b[9]).toMatchObject({ t: "option", id: "B" });
    expect(b[10]).toMatchObject({ t: "p", part: "7.2" });
  });
  it("vadný výřez není obrázek", () => {
    expect(parseTranscript("[[obrázek 1,2,0,4 | x]]")[0]!.t).toBe("p");
  });
});

// Se skutečnými přepisy (korpus není v gitu): CORPUS_DIR=… pnpm --filter @cermatlove/core test
const dir = process.env.CORPUS_DIR;
describe.skipIf(!dir || !existsSync(join(dir ?? "", "transcripts.jsonl")))("přepisy z korpusu", () => {
  const rows = dir ? readFileSync(join(dir, "transcripts.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  const texts = (bs: Block[]): string[] => bs.flatMap((x) => {
    if (x.t === "verse") return x.stanzas.flat().map(inlineText);
    if (x.t === "ul") return x.items.map(inlineText);
    if (x.t === "figure") return [];
    return [inlineText(x.c)];
  });
  it.each(rows.map((r: any) => [r.sha256.slice(0, 8), r]))("%s: žádné zbylé značky", (_s, r: any) => {
    const all = texts(parseTranscript(r.markdown)).join("\n").replaceAll("*****", "□"); // ***** = značka vynechaného místa
    expect(all).not.toMatch(/\*\*|__|\\frac|\\sqrt|\[\[|\^\{/);
    if (r.role === "question" && /^[A-F]\) /m.test(r.markdown)) expect(parseTranscript(r.markdown).some((x) => x.t === "option")).toBe(true);
  });
});
