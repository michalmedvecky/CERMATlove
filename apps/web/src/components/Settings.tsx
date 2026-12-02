"use client";
import { useState } from "react";
import { copy } from "@/copy/cs";

export function Settings(props: { examDate: string | null; dailyGoal: number; targetPoints: number | null }) {
  const [examDate, setExamDate] = useState(props.examDate ?? "");
  const [dailyGoal, setDailyGoal] = useState(props.dailyGoal);
  const [target, setTarget] = useState(props.targetPoints?.toString() ?? "");
  const [saved, setSaved] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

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
    </>
  );
}
