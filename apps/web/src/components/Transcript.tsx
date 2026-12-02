// Vykreslení textového přepisu zadání (cermatlove-md-v1, parser v @cermatlove/core).
import { Fragment, type ReactNode } from "react";
import type { Block, Inline, Rect } from "@cermatlove/core";

export function InlineView({ c }: { c: Inline[] }): ReactNode {
  return c.map((n, i) => {
    switch (n.t) {
      case "text": return <Fragment key={i}>{n.v}</Fragment>;
      case "br": return <br key={i} />;
      case "b": return <strong key={i}><InlineView c={n.c} /></strong>;
      case "i": return <em key={i}><InlineView c={n.c} /></em>;
      case "u": return <u key={i}><InlineView c={n.c} /></u>;
      case "sup": return <sup key={i}><InlineView c={n.c} /></sup>;
      case "sqrt": return <span key={i} className="tx-sqrt">√<span className="rad"><InlineView c={n.c} /></span></span>;
      case "frac": return (
        <span key={i} className="tx-frac" role="math">
          <span className="num"><InlineView c={n.num} /></span><span className="den"><InlineView c={n.den} /></span>
        </span>
      );
    }
  });
}

const rect = (r: Rect) => `${r.x},${r.y},${r.w},${r.h}`;
export function figureSrc(path: string, crop: Rect, masks: Rect[]) {
  return `/${path}?c=${rect(crop)}${masks.length ? `&m=${masks.map(rect).join(";")}` : ""}`;
}

/**
 * Tělo přepisu. Možnosti odpovědi kreslí TaskView jako tlačítka; inlineOptions je vypíše do textu (když tlačítka nesedí).
 * currentPart = číslo aktuální podúlohy (např. "7.2"): její odstavec se zvýrazní, ostatní ztlumí.
 */
export function TranscriptView({ blocks, path, currentPart, inlineOptions = false }: { blocks: Block[]; path: string; currentPart?: string | null; inlineOptions?: boolean }) {
  const hasParts = blocks.some((b) => b.t === "p" && b.part);
  return (
    <div className="tx">
      {blocks.map((b, i) => {
        switch (b.t) {
          case "h": return b.level === 1 ? <h3 key={i} className="tx-h1"><InlineView c={b.c} /></h3> : <h4 key={i} className={`tx-h${b.level}`}><InlineView c={b.c} /></h4>;
          case "p":
            if (b.part) {
              const cur = hasParts && currentPart ? (b.part === currentPart ? " cur" : " other") : "";
              return <p key={i} className={`tx-part${cur}`}><span className="no">{b.part}</span><span><InlineView c={b.c} /></span></p>;
            }
            return <p key={i}><InlineView c={b.c} /></p>;
          case "verse": return (
            <div key={i} className="tx-verse">
              {b.stanzas.map((st, j) => <p key={j}>{st.map((l, k) => <Fragment key={k}>{k > 0 && <br />}<InlineView c={l} /></Fragment>)}</p>)}
            </div>
          );
          case "ul": return <ul key={i}>{b.items.map((it, j) => <li key={j}><InlineView c={it} /></li>)}</ul>;
          case "note": return <p key={i} className="tx-note"><InlineView c={b.c} /></p>;
          case "source": return <p key={i} className="tx-src"><InlineView c={b.c} /></p>;
          case "figure":
            // eslint-disable-next-line @next/next/no-img-element
            return <img key={i} className="tx-fig" src={figureSrc(path, b.crop, b.masks)} alt={b.alt} width={b.crop.w} height={b.crop.h} loading="eager" />;
          case "option": return inlineOptions ? <p key={i} className="tx-opt"><b>{b.id})</b> <InlineView c={b.c} /></p> : null;
        }
      })}
    </div>
  );
}
