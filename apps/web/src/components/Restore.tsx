"use client";
import { useState } from "react";
import { copy } from "@/copy/cs";

export function Restore() {
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  async function go(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/recover", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) });
    if (r.ok) window.location.href = "/";
    else setErr(r.status === 429 ? "Moc pokusů. Zkus to za chvíli." : copy.recovery.restoreFail);
  }
  return (
    <form onSubmit={go} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <h1 style={{ fontSize: 28 }}>{copy.recovery.restoreTitle}</h1>
      <p style={{ margin: 0 }}>{copy.recovery.restoreLead}</p>
      <input aria-label="Záchranný kód" placeholder="kocka-raketa-mrak-pizza-42" value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="off" autoComplete="off" />
      {err && <p role="alert" className="small">{err}</p>}
      <button className="btn p">{copy.recovery.restoreCta}</button>
      <a className="small" href="/" style={{ textAlign: "center" }}>Zpět</a>
    </form>
  );
}
