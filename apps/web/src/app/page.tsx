import Link from "next/link";
import { currentStudent } from "@/lib/server/identity";
import { progress, todaysMix } from "@/lib/server/learning";
import { Onboarding } from "@/components/Onboarding";
import { Bodik } from "@/components/Bodik";
import { copy, SKILL_LABELS, SUBJECT } from "@/copy/cs";

export const dynamic = "force-dynamic";
const h = copy.home;

export default async function Home() {
  const s = await currentStudent();
  if (!s || !s.onboardedAt) return <Onboarding hasDevice={!!s} />;
  const [p, mix] = await Promise.all([progress(s), todaysMix(s)]);
  const next = mix.find((m) => !m.done);
  const pct = Math.min(100, Math.round((p.todayDone / p.dailyGoal) * 100));
  const goalDone = p.todayDone >= p.dailyGoal;

  return (
    <>
      <div className="top"><span className="disp" style={{ fontSize: 20 }}>{h.hi} 👋</span><span className="chip xp">{p.totalXp} XP</span></div>
      <section className="streak" aria-label="Řada">
        <div className="row between">
          <div><div className="n" data-testid="streak">{p.streak.current}</div><div style={{ fontWeight: 600 }}>{h.streakDays(p.streak.current)}. {p.streak.atRisk ? h.atRisk : h.streakLine(p.streak.current)}</div></div>
          <Bodik mood={p.streak.atRisk ? "sleep" : goalDone ? "hype" : "chill"} size={68} />
        </div>
        <div className="days" aria-label="Posledních 7 dní">{p.week.map((d) => <span key={d.date} className={d.freeze ? "fz" : d.goalMet ? "on" : ""} title={d.date} />)}</div>
        {p.streak.freezes > 0 && <div className="small" style={{ color: "#c9c0da", marginTop: 8 }}>Chill pass: {p.streak.freezes}× (zachrání řadu, když jeden den vynecháš)</div>}
      </section>
      <section className="card">
        <div className="row between"><b>{goalDone ? h.goalDone : h.goal}</b><span className="small" data-testid="goal">{p.todayDone} / {p.dailyGoal}</span></div>
        <div className="bar" style={{ marginTop: 8 }}><b style={{ width: `${pct}%` }} /></div>
      </section>
      <section className="card" style={{ background: "color-mix(in srgb,var(--sky) 12%,var(--card))" }}>
        <b>{h.mix}</b>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
          {mix.map((m) => (
            <Link key={m.id} href={`/ukol/${encodeURIComponent(m.id)}?z=mix`} className={`mixitem${m.done ? " done" : ""}`}>
              <span className="tick" aria-hidden />
              <span style={{ flex: 1 }}><b>{SKILL_LABELS[m.item.skillId] ?? m.item.skillId}</b><br /><span className="small">{SUBJECT[m.item.subject]} · {h.reasons[m.reason]}</span></span>
              <span className={`chip ${m.item.subject}`}>{m.item.subject === "M" ? "M" : "ČJ"}</span>
            </Link>
          ))}
          {mix.length === 0 && <p>{h.allDone}</p>}
        </div>
      </section>
      <div style={{ flex: 1 }} />
      {next ? <Link className="btn p" href={`/ukol/${encodeURIComponent(next.id)}?z=mix`}>{h.go}</Link> : <p className="small">{h.allDone}</p>}
      <Link className="btn s" href="/mapa">{h.map}</Link>
      <div className="row between small"><span>{h.noTimer}</span><Link href="/nastaveni">Nastavení</Link></div>
    </>
  );
}
