"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { copy } from "@/copy/cs";
import { Bodik } from "./Bodik";

const c = copy.onboarding;
export function defaultExamDate(now = new Date()) {
  // Jednotná přijímací zkouška bývá v polovině dubna; po dubnu nabídneme příští rok.
  const y = now.getMonth() > 3 ? now.getFullYear() + 1 : now.getFullYear();
  return `${y}-04-12`;
}

export function Onboarding({ hasDevice }: { hasDevice: boolean }) {
  const router = useRouter();
  const [examDate, setExamDate] = useState(defaultExamDate());
  const [dailyGoal, setDailyGoal] = useState(3);
  const [target, setTarget] = useState("");
  const [recovery, setRecovery] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      let code: string | null = null;
      if (!hasDevice) {
        const r = await fetch("/api/device", { method: "POST" });
        if (r.ok) code = (await r.json()).recovery;
        else if (r.status !== 409) throw new Error();
      }
      const r2 = await fetch("/api/me", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ examDate: examDate || null, dailyGoal, targetPoints: target === "" ? null : Number(target) }) });
      if (!r2.ok) throw new Error();
      if (code) setRecovery(code);
      else await finish();
    } catch { setErr("Něco se pokazilo. Zkus to prosím znovu."); } finally { setBusy(false); }
  }
  async function finish() {
    await fetch("/api/me", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ onboarded: true }) });
    router.refresh();
  }

  if (recovery) return (
    <>
      <Bodik mood="hype" size={88} />
      <h1 style={{ fontSize: 30 }}>{copy.recovery.title}</h1>
      <p>{copy.recovery.lead}</p>
      <div className="code" data-testid="recovery-code">{recovery}</div>
      <button className="btn l" onClick={finish}>{copy.recovery.ok}</button>
    </>
  );

  return (
    <form onSubmit={start} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="row between"><h1 style={{ fontSize: 32 }}>CERMAT<span style={{ color: "var(--pink)" }}>love</span></h1><Bodik className="hop" size={72} /></div>
      <h2 style={{ fontSize: 22 }}>{c.title}</h2>
      <p style={{ margin: 0 }}>{c.lead}</p>
      <div className="field"><label htmlFor="exam">{c.examDate}</label><input id="exam" type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} /><span className="small">{c.examHint}</span></div>
      <div className="field"><label htmlFor="goal">{c.dailyGoal}</label>
        <select id="goal" value={dailyGoal} onChange={(e) => setDailyGoal(Number(e.target.value))}>
          {[1, 2, 3, 4, 5, 7, 10].map((n) => <option key={n} value={n}>{n} {n === 1 ? "úloha" : n <= 4 ? "úlohy" : "úloh"}</option>)}
        </select></div>
      <div className="field"><label htmlFor="target">{c.target}</label><input id="target" type="number" inputMode="numeric" min={0} max={100} value={target} onChange={(e) => setTarget(e.target.value)} /><span className="small">{c.targetHint}</span></div>
      {err && <p role="alert">{err}</p>}
      <button className="btn p" disabled={busy}>{c.start}</button>
      <a className="small" href="/obnovit" style={{ textAlign: "center" }}>{c.restore}</a>
    </form>
  );
}
