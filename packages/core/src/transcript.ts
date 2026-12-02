// Parser textových přepisů zadání (formát cermatlove-md-v1). Čistá funkce bez DOM: web z AST staví React.
//
// Bloky (po řádcích):
//   # / ## / ###  nadpis            ::: verse … :::  báseň (zachová řádky, prázdný řádek = sloka)
//   prázdný řádek odděluje odstavce  - položka         odrážka
//   A) …          možnost odpovědi  ^ …             poznámka pod čarou / vysvětlivka (malým písmem)
//   ~ …           zdroj (vpravo)    7.2 …           odstavec podúlohy (lze zvýraznit aktuální část)
//   [[obrázek x,y,w,h ! mx,my,mw,mh … | popis]]  výřez z původního obrázku (souřadnice v pixelech, ! = bílá maska)
// Inline: **tučně**, *kurzíva*, __podtržení__ (lze vnořovat), \* doslovná hvězdička, ^{1} horní index,
//   \frac{čitatel}{jmenovatel} (lze vnořovat), \sqrt{…}. Jeden konec řádku uvnitř odstavce = zalomení řádku.

export type Inline =
  | { t: "text"; v: string }
  | { t: "br" }
  | { t: "b" | "i" | "u" | "sup" | "sqrt"; c: Inline[] }
  | { t: "frac"; num: Inline[]; den: Inline[] };

export interface Rect { x: number; y: number; w: number; h: number }

export type Block =
  | { t: "h"; level: 1 | 2 | 3; c: Inline[] }
  | { t: "p"; c: Inline[]; part?: string }
  | { t: "verse"; stanzas: Inline[][][] }
  | { t: "ul"; items: Inline[][] }
  | { t: "note"; c: Inline[] }
  | { t: "source"; c: Inline[] }
  | { t: "option"; id: string; c: Inline[] }
  | { t: "figure"; crop: Rect; masks: Rect[]; alt: string };

const FIG = /^\[\[obrázek\s+([^|\]]+?)\s*(?:\|\s*([^\]]*))?\]\]$/;
const OPT = /^([A-F])\)\s+(.*)$/;
const PART = /^(\d+\.\d+)\s+(.*)$/s;

function rect(s: string): Rect | null {
  const n = s.split(",").map((x) => Number(x.trim()));
  if (n.length !== 4 || n.some((x) => !Number.isInteger(x) || x < 0 || x > 20000)) return null;
  const [x, y, w, h] = n as [number, number, number, number];
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}

export function parseFigure(line: string): Extract<Block, { t: "figure" }> | null {
  const m = FIG.exec(line.trim());
  if (!m) return null;
  const rects = m[1]!.split("!").map((r) => rect(r));
  if (!rects.length || rects.some((r) => !r)) return null;
  const [crop, ...masks] = rects as Rect[];
  return { t: "figure", crop: crop!, masks, alt: (m[2] ?? "").trim() };
}

/** Vyváženě načte obsah {…} od pozice i (s[i] === "{"). Vrací [obsah, index za "}"] nebo null. */
function braced(s: string, i: number): [string, number] | null {
  if (s[i] !== "{") return null;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === "\\") { j++; continue; }
    if (s[j] === "{") depth++;
    else if (s[j] === "}" && --depth === 0) return [s.slice(i + 1, j), j + 1];
  }
  return null;
}

type Frame = { t: "root" | "b" | "i" | "u"; c: Inline[] };

export function parseInline(s: string): Inline[] {
  const stack: Frame[] = [{ t: "root", c: [] }];
  let buf = "";
  const top = () => stack[stack.length - 1]!;
  const flush = () => { if (buf) { top().c.push({ t: "text", v: buf }); buf = ""; } };
  const open = (t: Frame["t"]) => { flush(); stack.push({ t, c: [] }); };
  const close = () => { flush(); const f = stack.pop()!; if (f.c.length) top().c.push({ t: f.t as "b" | "i" | "u", c: f.c }); };
  const inStack = (t: Frame["t"]) => stack.some((f) => f.t === t);

  for (let i = 0; i < s.length;) {
    const ch = s[i]!;
    if (ch === "\\" && s[i + 1] === "*") { buf += "*"; i += 2; continue; }
    if (ch === "\\" && s.startsWith("\\frac", i)) {
      const a = braced(s, i + 5), b = a && braced(s, a[1]);
      if (a && b) { flush(); top().c.push({ t: "frac", num: parseInline(a[0]), den: parseInline(b[0]) }); i = b[1]; continue; }
    }
    if (ch === "\\" && s.startsWith("\\sqrt", i)) {
      const a = braced(s, i + 5);
      if (a) { flush(); top().c.push({ t: "sqrt", c: parseInline(a[0]) }); i = a[1]; continue; }
    }
    if (ch === "^" && s[i + 1] === "{") {
      const a = braced(s, i + 1);
      if (a) { flush(); top().c.push({ t: "sup", c: parseInline(a[0]) }); i = a[1]; continue; }
    }
    if (ch === "\n") { flush(); top().c.push({ t: "br" }); i++; continue; }
    if (ch === "_" && s[i + 1] === "_") {
      if (top().t === "u") close(); else if (inStack("u")) { while (top().t !== "u") close(); close(); } else open("u");
      i += 2; continue;
    }
    if (ch === "*") {
      let run = 0;
      while (s[i + run] === "*") run++;
      i += run;
      while (run > 0) {
        if (top().t === "i") { close(); run -= 1; }
        else if (top().t === "b" && run >= 2) { close(); run -= 2; }
        else if (run >= 2 && !inStack("b")) { open("b"); run -= 2; }
        else if (!inStack("i")) { open("i"); run -= 1; }
        else if (run >= 2 && inStack("b")) { while (top().t !== "b") close(); close(); run -= 2; }
        else { while (top().t !== "i") close(); close(); run -= 1; }
      }
      continue;
    }
    buf += ch; i++;
  }
  flush();
  while (stack.length > 1) close(); // neuzavřené značky nevadí, text se neztratí
  return stack[0]!.c;
}

export function parseTranscript(md: string): Block[] {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const out: Block[] = [];
  let para: string[] = [];
  let list: string[] = [];
  const endPara = () => {
    if (!para.length) return;
    const text = para.join("\n");
    const m = PART.exec(text);
    out.push(m ? { t: "p", part: m[1], c: parseInline(m[2]!) } : { t: "p", c: parseInline(text) });
    para = [];
  };
  const endList = () => { if (list.length) { out.push({ t: "ul", items: list.map(parseInline) }); list = []; } };
  const end = () => { endPara(); endList(); };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]!;
    const line = raw.trimEnd();
    if (/^:::\s*verse\s*$/.test(line)) {
      end();
      const stanzas: Inline[][][] = [[]];
      for (i++; i < lines.length && !/^:::\s*$/.test(lines[i]!.trim()); i++) {
        const l = lines[i]!.trimEnd();
        if (!l.trim()) { if (stanzas[stanzas.length - 1]!.length) stanzas.push([]); }
        else stanzas[stanzas.length - 1]!.push(parseInline(l));
      }
      out.push({ t: "verse", stanzas: stanzas.filter((st) => st.length) });
      continue;
    }
    if (!line.trim()) { end(); continue; }
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) { end(); out.push({ t: "h", level: h[1]!.length as 1 | 2 | 3, c: parseInline(h[2]!) }); continue; }
    const fig = parseFigure(line);
    if (fig) { end(); out.push(fig); continue; }
    if (line.startsWith("^ ")) { end(); out.push({ t: "note", c: parseInline(line.slice(2)) }); continue; }
    if (line.startsWith("~ ")) { end(); out.push({ t: "source", c: parseInline(line.slice(2)) }); continue; }
    const o = OPT.exec(line);
    if (o) { end(); out.push({ t: "option", id: o[1]!, c: parseInline(o[2]!) }); continue; }
    if (line.startsWith("- ")) { endPara(); list.push(line.slice(2)); continue; }
    endList();
    para.push(line);
  }
  end();
  return out;
}

/** Prostý text z inline uzlů (alt texty, aria-label, testy). Zlomek a/b, odmocnina √(…). */
export function inlineText(c: Inline[]): string {
  return c.map((n) => {
    switch (n.t) {
      case "text": return n.v;
      case "br": return "\n";
      case "frac": return `${inlineText(n.num)}/${inlineText(n.den)}`;
      case "sqrt": return `√(${inlineText(n.c)})`;
      case "sup": return `^${inlineText(n.c)}`;
      default: return inlineText(n.c);
    }
  }).join("");
}
