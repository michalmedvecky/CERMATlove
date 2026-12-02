"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { copy } from "@/copy/cs";

const t = copy.parent;
export function ParentPair() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  async function pair(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(false);
    const r = await fetch("/api/parent/pair", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) });
    setBusy(false);
    if (!r.ok) { setErr(true); return; }
    setCode(""); router.refresh();
  }
  return (
    <form onSubmit={pair} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div className="field"><label htmlFor="pcode">{t.codeLabel}</label>
        <input id="pcode" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={8} autoComplete="off" autoCapitalize="characters" style={{ letterSpacing: ".2em", fontWeight: 700 }} /></div>
      {err && <p role="alert" className="small">{t.pairFail}</p>}
      <button className="btn l" disabled={busy || code.replace(/\W/g, "").length !== 6}>{t.pairCta}</button>
    </form>
  );
}

export function ParentUnlink({ studentId }: { studentId: string }) {
  const router = useRouter();
  const [ask, setAsk] = useState(false);
  async function unlink() {
    await fetch("/api/parent/unlink", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ studentId }) });
    router.refresh();
  }
  return ask ? (
    <span className="row" style={{ gap: 6 }}><span className="small">{t.unlinkConfirm}</span><button className="linkbtn" onClick={unlink}>{t.unlink}</button><button className="linkbtn" onClick={() => setAsk(false)}>Zpět</button></span>
  ) : <button className="linkbtn" onClick={() => setAsk(true)}>{t.unlink}</button>;
}
