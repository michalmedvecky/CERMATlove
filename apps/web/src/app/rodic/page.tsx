import type { Metadata } from "next";
import { childrenOverview, currentParent } from "@/lib/server/parent";
import { ParentPair, ParentUnlink } from "@/components/Parent";
import { copy, NODE_LABELS, SUBJECT } from "@/copy/cs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Přehled pro rodiče · CERMATlove", robots: { index: false } };
const t = copy.parent;
const czDate = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("cs-CZ", { day: "numeric", month: "long", year: "numeric" });

export default async function ParentPage() {
  const parent = await currentParent();
  const kids = parent ? await childrenOverview(parent.id) : [];
  return (
    <div className="parent" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <h1 style={{ fontSize: 26 }}>{t.title}</h1>
      {!kids.length && <p>{t.lead}</p>}
      {kids.map((k, i) => {
        const paceText = k.pace.status === "tight" || k.pace.status === "behind" ? t.pace[k.pace.status](k.pace.extraPerDay ?? 1) : t.pace[k.pace.status as "on_track" | "done" | "no_deadline"];
        return (
          <section key={k.studentId} className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }} data-testid="child">
            <div className="row between"><h2>{k.nickname || t.child(i + 1)}</h2><ParentUnlink studentId={k.studentId} /></div>
            <div className="kpis">
              <div className="kpi"><div className="small">{t.streak}</div><div className="v" data-testid="p-streak">{k.streak.current}</div><div className="small">{t.longest(k.streak.longest)}</div></div>
              <div className="kpi"><div className="small">{t.week}</div><div className="v">{t.weekItems(k.itemsWeek)}</div><div className="small">{t.weekMinutes(k.minutesWeek)}</div></div>
              {(["M", "CJ"] as const).map((s) => (
                <div className="kpi" key={s}><div className="small">{t.estimate}: {SUBJECT[s]}</div>
                  {k.estimate[s].ready ? <div className="v">{k.estimate[s].points} / 50</div> : <div className="small">{t.estimateNotYet}</div>}
                  <div className="small">{k.targetPoints != null ? t.target(k.targetPoints) : t.noTarget}</div></div>
              ))}
            </div>
            <div className={`pace ${k.pace.status}`}>{paceText}</div>
            <div className="small">{k.examDate ? t.exam(czDate(k.examDate)) : t.noExam} · {t.solved(k.solved, k.poolSize)}</div>
            <div>
              <b>{t.topics}</b>
              <div className="topics" style={{ marginTop: 6 }}>
                {k.map.map((n) => (
                  <div className="topic" key={n.nodeId}>
                    <span>{SUBJECT[n.subject]}: {NODE_LABELS[n.nodeId] ?? n.nodeId}</span><span className="small">{n.solved}/{n.total} · {t.level(n.level)}</span>
                    <div className="bar"><b style={{ width: `${Math.round((100 * n.solved) / Math.max(1, n.total))}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );
      })}
      <section className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <b>{kids.length ? t.addChild : t.pairTitle}</b>
        <p className="small" style={{ margin: 0 }}>{t.pairLead}</p>
        <ParentPair />
      </section>
      <p className="small">{t.privacy}</p>
    </div>
  );
}
