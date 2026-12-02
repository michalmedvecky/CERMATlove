"use client";
import { useState } from "react";
import { copy } from "@/copy/cs";

export function Settings(props: { examDate: string | null; dailyGoal: number; targetPoints: number | null; parentsLinked: number; parentUrl: string }) {
  const [examDate, setExamDate] = useState(props.examDate ?? "");
  const [dailyGoal, setDailyGoal] = useState(props.dailyGoal);
  const [target, setTarget] = useState(props.targetPoints?.toString() ?? "");
  const [saved, setSaved] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [pairing, setPairing] = useState<string | null>(null);
  const [linked, setLinked] = useState(props.parentsLinked);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/me", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ examDate: examDate || null, dailyGoal, targetPoints: target === "" ? null : Number(target) }) });
    setSaved(r.ok);
  }
  async function rotate() {
    const r = await fetch("/api/me", { method: "POST" });
    if (r.ok) setCode((await r.json()).recovery);
    setConfirm(false);
  }
  async function newPairing() {
    const r = await fetch("/api/pairing", { method: "POST" });
    if (r.ok) setPairing((await r.json()).code);
  }
  async function revokeParents() {
    const r = await fetch("/api/pairing", { method: "DELETE" });
    if (r.ok) setLinked(0);
  }
  return (
    <>
      <form onSubmit={save} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="field"><label htmlFor="exam">{copy.onboarding.examDate}</label><input id="exam" type="date" value={examDate} onChange={(e) => { setExamDate(e.target.value); setSaved(false); }} /></div>
        <div className="field"><label htmlFor="goal">{copy.onboarding.dailyGoal}</label><input id="goal" type="number" min={1} max={10} value={dailyGoal} onChange={(e) => { setDailyGoal(Number(e.target.value)); setSaved(false); }} /></div>
        <div className="field"><label htmlFor="target">{copy.onboarding.target}</label><input id="target" type="number" min={0} max={100} value={target} onChange={(e) => { setTarget(e.target.value); setSaved(false); }} /></div>
        <button className="btn l">{copy.settings.save}</button>
        {saved && <p role="status" className="small">{copy.settings.saved}</p>}
      </form>
      <section className="card">
        <b>{copy.recovery.title}</b>
        <p className="small">{copy.recovery.lead}</p>
        {code ? <div className="code">{code}</div> : confirm ? (
          <><p className="small">{copy.settings.newCodeWarn}</p><button className="btn p" onClick={rotate}>Ano, nový kód</button><button className="btn s" style={{ marginTop: 8 }} onClick={() => setConfirm(false)}>Zpět</button></>
        ) : <button className="btn s" onClick={() => setConfirm(true)}>{copy.settings.newCode}</button>}
      </section>
      <section className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <b>{copy.settings.parentTitle}</b>
        <p className="small" style={{ margin: 0 }}>{copy.settings.parentLead}</p>
        <p className="small" style={{ margin: 0 }} data-testid="parents-linked">{copy.settings.parentLinked(linked)}</p>
        {pairing ? (<><div className="code" data-testid="pairing-code">{pairing}</div><p className="small" style={{ margin: 0 }}>{copy.settings.parentCodeShow(props.parentUrl)}</p></>)
          : <button className="btn s" onClick={newPairing}>{copy.settings.parentCode}</button>}
        {linked > 0 && <button className="linkbtn" style={{ alignSelf: "flex-start" }} onClick={revokeParents}>{copy.settings.parentRevoke}</button>}
      </section>
    </>
  );
}
