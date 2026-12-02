"use client";
import { useEffect, useRef, useState } from "react";
import { copy } from "@/copy/cs";
import { Bodik } from "./Bodik";

const t = copy.tutor;
type Msg = { role: "user" | "assistant"; content: string; crisis?: boolean };
type Quick = keyof typeof t.quick;

export function TutorChat({ itemId }: { itemId: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const started = useRef(false);
  const end = useRef<HTMLDivElement>(null);

  async function send(body: { message?: string; quick?: Quick | "start" }, shown: string | null) {
    if (busy) return;
    setBusy(true); setNote(null);
    if (shown) setMsgs((m) => [...m, { role: "user", content: shown }]);
    const r = await fetch(`/api/items/${encodeURIComponent(itemId)}/tutor`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    setBusy(false);
    if (r.status === 429) { const d = await r.json().catch(() => ({})); setNote(d.error === "limit" ? t.limit : t.error); return; }
    if (!r.ok) { setNote(r.status === 503 ? t.unavailable : t.error); return; }
    const d = await r.json();
    setMsgs((m) => [...m, { role: "assistant", content: d.reply, crisis: d.crisis }]);
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    fetch(`/api/items/${encodeURIComponent(itemId)}/tutor`).then(async (r) => {
      const d = r.ok ? await r.json() : { messages: [] };
      // první zprávu (start) žák neviděl napsat, nezobrazujeme ji
      const ms: Msg[] = d.messages.filter((m: Msg, i: number) => !(i === 0 && m.role === "user"));
      if (ms.length) setMsgs(ms); else send({ quick: "start" }, null);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId]);

  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [msgs.length, busy]);

  return (
    <section className="tutor" aria-label={t.title}>
      <div className="lbl">{t.label}</div>
      <div className="msgs" role="log" aria-live="polite">
        {msgs.map((m, i) => (
          <div key={i} className={`msg ${m.role === "user" ? "me" : "ai"}${m.crisis ? " crisis" : ""}`}>
            {m.role === "assistant" && !m.crisis && <Bodik mood="hmm" size={28} />}
            <p>{m.content}</p>
          </div>
        ))}
        {busy && <div className="msg ai"><Bodik mood="hmm" size={28} /><p className="small">{t.thinking}</p></div>}
        <div ref={end} />
      </div>
      {note && <p role="alert" className="small">{note}</p>}
      <div className="quick">
        {(Object.keys(t.quick) as Quick[]).map((q) => <button key={q} className="qbtn" disabled={busy} onClick={() => send({ quick: q }, t.quick[q])}>{t.quick[q]}</button>)}
      </div>
      <form className="say" onSubmit={(e) => { e.preventDefault(); const m = text.trim(); if (!m) return; setText(""); send({ message: m }, m); }}>
        <input aria-label={t.placeholder} placeholder={t.placeholder} value={text} onChange={(e) => setText(e.target.value)} maxLength={600} autoComplete="off" />
        <button className="btn p" disabled={busy || !text.trim()}>{t.send}</button>
      </form>
    </section>
  );
}
