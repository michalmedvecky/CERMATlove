import Link from "next/link";
import { redirect } from "next/navigation";
import { currentStudent } from "@/lib/server/identity";
import { progress } from "@/lib/server/learning";
import { copy, NODE_LABELS, SUBJECT } from "@/copy/cs";

export const dynamic = "force-dynamic";
const m = copy.map;

export default async function MapPage() {
  const s = await currentStudent();
  if (!s?.onboardedAt) redirect("/");
  const p = await progress(s);
  const pc = p.pace;
  const paceText = pc.status === "tight" ? m.pace.tight(pc.extraPerDay) : pc.status === "behind" ? m.pace.behind(pc.extraPerDay) : m.pace[pc.status];
  const good = p.map.filter((n) => n.level >= 3).sort((a, b) => b.level - a.level);
  const potential = p.map.filter((n) => n.level > 0 && n.level < 3).sort((a, b) => a.level - b.level);
  const untried = p.map.filter((n) => n.level === 0);
  const Node = ({ n }: { n: (typeof p.map)[number] }) => (
    <Link className="node" href={`/procvic/${encodeURIComponent(n.nodeId)}`}>
      <span><b>{NODE_LABELS[n.nodeId] ?? n.nodeId}</b><br /><span className="small">{SUBJECT[n.subject]} · {m.solved(n.solved, n.total)}</span></span>
      <span className="bar"><b className={n.subject} style={{ width: `${Math.max(4, n.level * 20)}%` }} /></span>
      <b aria-label={`úroveň ${n.level} z 5`}>{n.level}</b>
    </Link>
  );
  return (
    <>
      <div className="top"><Link href="/">← Domů</Link><span className="chip xp">{p.solved} / {p.poolSize} vyřešeno</span></div>
      <h1 style={{ fontSize: 28 }}>{m.title}</h1>
      <section className={`pace ${pc.status}`} data-testid="pace">
        <b>{paceText}</b>
        {pc.daysLeft != null && <div className="small" style={{ color: "inherit", opacity: .8 }}>{m.daysLeft(pc.daysLeft)}{p.targetPoints != null ? ` · cíl ${p.targetPoints} bodů` : ""}</div>}
      </section>
      <section className="card">
        <b>{m.estimate}</b>
        <div className="est" style={{ marginTop: 8 }}>
          {(["CJ", "M"] as const).map((subj) => {
            const e = p.estimate[subj];
            return (
              <div key={subj} data-testid={`estimate-${subj}`}>
                <div className="num">{e.ready ? e.points : "?"}</div>
                <span className="small">{e.ready ? `z 50 · ${SUBJECT[subj].toLowerCase()}` : `${SUBJECT[subj]}: ${m.estimateNeed(5 - e.tried)}`}</span>
              </div>
            );
          })}
        </div>
        {!p.estimate.CJ.ready && !p.estimate.M.ready && <p className="small" style={{ margin: "6px 0 0" }}>{m.estimateEmpty}</p>}
      </section>
      {good.length > 0 && <><h2 style={{ fontSize: 18 }}>{m.good}</h2><div className="nodes">{good.map((n) => <Node key={n.nodeId} n={n} />)}</div></>}
      {potential.length > 0 && <><h2 style={{ fontSize: 18 }}>{m.potential}</h2><div className="nodes">{potential.map((n) => <Node key={n.nodeId} n={n} />)}</div></>}
      {untried.length > 0 && <><h2 style={{ fontSize: 18 }}>{m.untried}</h2><div className="nodes">{untried.map((n) => <Node key={n.nodeId} n={n} />)}</div></>}
    </>
  );
}
