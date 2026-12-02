"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PublicItem } from "@/lib/server/learning";
import { copy, SKILL_LABELS, SUBJECT, TERM } from "@/copy/cs";
import { Bodik } from "./Bodik";
import { PhotoPanel, type PhotoRead } from "./PhotoPanel";
import { TutorChat } from "./TutorChat";

const t = copy.task;
type Phase = "answering" | "correct" | "wrong";
interface HelpData { hint?: string | null; explanation?: string | null; officialAnswer?: string | null; unit?: string | null }
type HelpUsed = "none" | "hint" | "explanation" | "tutor";
const RANK: Record<HelpUsed, number> = { none: 0, hint: 1, tutor: 2, explanation: 3 };
const maxHelp = (a: HelpUsed, b: HelpUsed) => (RANK[a] >= RANK[b] ? a : b);

export function TaskView({ item, nextHref, features }: { item: PublicItem; nextHref: string; features: { tutor: boolean; photo: boolean } }) {
  const router = useRouter();
  const [answer, setAnswer] = useState("");
  const [phase, setPhase] = useState<Phase>("answering");
  const [helpUsed, setHelpUsed] = useState<HelpUsed>("none");
  const [photoOpen, setPhotoOpen] = useState(false);
  const [photo, setPhoto] = useState<{ id: string; read: string; confirm: boolean } | null>(null);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [help, setHelp] = useState<HelpData>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [reward, setReward] = useState<{ xp: number; goal: number | null } | null>(null);
  const started = useRef(Date.now());
  const media = [...item.displayMedia].sort((a, b) => a.order - b.order);

  useEffect(() => { started.current = Date.now(); }, [item.id]);

  async function submit(e?: React.FormEvent, override?: { answer: string; photoId: string }) {
    e?.preventDefault();
    const value = override?.answer ?? answer;
    const photoId = override?.photoId ?? photo?.id;
    if (!value.trim()) { setMsg(t.empty); return; }
    setBusy(true); setMsg(null);
    const r = await fetch(`/api/items/${encodeURIComponent(item.id)}/attempt`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ answer: value, timeSpentMs: Date.now() - started.current, helpUsed, photoId }), // čas se měří tiše, nikde se neukazuje
    });
    setBusy(false);
    if (!r.ok) { setMsg("Něco se pokazilo. Zkus to znovu."); return; }
    const d = await r.json();
    setReward({ xp: d.xp, goal: d.goalJustMet ? d.streak : null });
    setPhase(d.result.isCorrect ? "correct" : "wrong");
    router.refresh();
  }

  async function loadHelp(level: "hint" | "explanation") {
    const r = await fetch(`/api/items/${encodeURIComponent(item.id)}/help?level=${level}`);
    if (r.ok) setHelp(await r.json());
    setHelpUsed((h) => maxHelp(h, level));
  }
  function openTutor() { setTutorOpen(true); setHelpUsed((h) => maxHelp(h, "tutor")); }
  function retry() { setPhase("answering"); setAnswer(""); setPhoto(null); started.current = Date.now(); }

  // Fotka: LLM jen přečte odpověď. Jistě přečtenou rovnou odešleme, nejistou necháme žáka potvrdit/opravit.
  const onPhotoRead = useCallback((r: PhotoRead) => {
    setPhotoOpen(false);
    setAnswer(r.answer);
    setPhoto({ id: r.photoId, read: r.answer, confirm: r.needsConfirm });
    if (!r.needsConfirm) void submit(undefined, { answer: r.answer, photoId: r.photoId });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [helpUsed]);

  const locked = phase !== "answering";
  return (
    <>
      <div className="top"><Link href="/">← {t.home}</Link><span className={`chip ${item.subject}`}>{SUBJECT[item.subject]} · {SKILL_LABELS[item.skillId] ?? item.skillId}</span></div>
      <div className="small">{t.official(item.year, TERM[item.term] ?? item.term, item.itemNumber)}</div>
      <p style={{ margin: 0, fontWeight: 600 }}>{item.prompt}</p>
      <div className="media">
        {media.map((m) => (
          <figure key={m.path}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/${m.path}`} alt={t.imageAlt(m.role)} loading="eager" />
            <figcaption>{m.role === "stimulus" ? "Výchozí text / obrázek" : "Zadání"}</figcaption>
          </figure>
        ))}
      </div>

      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {item.answerType === "single_choice" && item.options ? (
          <div className="opts" role="radiogroup" aria-label="Možnosti">
            {item.options.map((o) => {
              const cls = answer === o.id ? (phase === "correct" ? "right" : phase === "wrong" ? "wrong" : "sel") : "";
              return <button type="button" key={o.id} role="radio" aria-checked={answer === o.id} className={`opt ${cls}`} disabled={locked} onClick={() => setAnswer(o.id)}>{o.label}</button>;
            })}
          </div>
        ) : (
          <div className="numrow">
            <input aria-label={t.answerPlaceholder} placeholder={t.answerPlaceholder} value={answer} onChange={(e) => setAnswer(e.target.value)} disabled={locked} inputMode="decimal" autoComplete="off" maxLength={60} />
            {item.answerUnit && <span className="unit">{item.answerUnit}</span>}
          </div>
        )}
        {photo && phase === "answering" && (
          <p role="status" className="small">{photo.confirm ? <>{copy.photo.confirm(photo.read)} {copy.photo.confirmHint}</> : copy.photo.readAs(photo.read)}</p>
        )}
        {msg && <p role="alert" className="small">{msg}</p>}
        {phase === "answering" && <button className="btn p" disabled={busy}>{t.submit}</button>}
      </form>
      {phase === "answering" && features.photo && item.subject === "M" && !photoOpen && (
        <button className="btn s" onClick={() => setPhotoOpen(true)}>{t.paper}</button>
      )}
      {photoOpen && phase === "answering" && <PhotoPanel itemId={item.id} onRead={onPhotoRead} onClose={() => setPhotoOpen(false)} />}

      {phase === "correct" && (
        <div className="result ok" role="status"><Bodik mood="hype" size={56} /><div><b className="disp" style={{ fontSize: 20 }}>{t.correct[item.id.length % t.correct.length]}</b><div>{reward && t.xp(reward.xp)}{reward?.goal ? ` · ${t.goalMet(reward.goal)}` : ""}</div></div></div>
      )}
      {phase === "wrong" && (
        <div className="result ko" role="status"><Bodik mood="hmm" size={56} /><div><b className="disp" style={{ fontSize: 20 }}>{t.wrong}</b><div>{t.wrongLead}{reward?.goal ? ` ${t.goalMet(reward.goal)}` : ""}</div></div></div>
      )}

      {(help.hint || help.explanation) && (
        <div className="help">
          <div className="lbl">{t.helpLabel}</div>
          {help.hint && <p style={{ margin: "0 0 6px" }}><b>Nápověda:</b> {help.hint}</p>}
          {help.explanation && <p style={{ margin: 0 }}><b>Vysvětlení:</b> {help.explanation}</p>}
        </div>
      )}
      {help.officialAnswer && (
        <div className="key"><span className="small">{t.officialKey}:</span> <b>{help.officialAnswer}{help.unit && item.answerType === "short_numeric" ? ` ${help.unit}` : ""}</b></div>
      )}

      {tutorOpen && <TutorChat itemId={item.id} />}

      {phase === "wrong" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {!help.hint && item.hasHelp && <button className="btn s" onClick={() => loadHelp("hint")}>{t.hint}</button>}
          {features.tutor && !tutorOpen && <button className="btn l" onClick={openTutor}>{t.explain}</button>}
          {!help.explanation && <button className={`btn ${features.tutor ? "s" : "l"}`} onClick={() => loadHelp("explanation")}>{features.tutor ? t.showSolution : t.explain}</button>}
          {!help.explanation && <button className="btn s" onClick={retry}>{t.retry}</button>}
        </div>
      )}
      {phase === "answering" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {item.hasHelp && !help.hint && <button className="btn s" onClick={() => loadHelp("hint")}>{t.hint}</button>}
          {features.tutor && !tutorOpen && <button className="btn s" onClick={openTutor}>{t.explain}</button>}
        </div>
      )}
      {locked && <Link className="btn p" href={nextHref}>{nextHref === "/" ? t.home : t.next}</Link>}
    </>
  );
}
