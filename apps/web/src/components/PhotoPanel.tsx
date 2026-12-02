"use client";
import { useEffect, useRef, useState } from "react";
import { copy } from "@/copy/cs";

const t = copy.photo;
type Status = "init" | "waiting" | "processing" | "done" | "failed" | "expired" | "unavailable";
export interface PhotoRead { photoId: string; answer: string; needsConfirm: boolean; unreadable: boolean }

/** Desktop: QR na /u/<token>. Mobil: rovnou fotoaparát. Výsledek = jen přečtená odpověď, hodnotí grading. */
export function PhotoPanel({ itemId, onRead, onClose }: { itemId: string; onRead: (r: PhotoRead) => void; onClose: () => void }) {
  const [session, setSession] = useState<{ id: string; url: string; qrSvg: string } | null>(null);
  const [status, setStatus] = useState<Status>("init");
  const [err, setErr] = useState<string | null>(null);
  const [n, setN] = useState(0); // nová relace = znovu vyfotit
  const fileRef = useRef<HTMLInputElement>(null);
  const reported = useRef(false);

  useEffect(() => {
    let dead = false;
    reported.current = false;
    setStatus("init"); setErr(null);
    fetch(`/api/items/${encodeURIComponent(itemId)}/photo`, { method: "POST" }).then(async (r) => {
      if (dead) return;
      if (!r.ok) { setStatus("unavailable"); return; }
      setSession(await r.json()); setStatus("waiting");
    });
    return () => { dead = true; };
  }, [itemId, n]);

  useEffect(() => {
    if (!session || !(status === "waiting" || status === "processing" || status === "failed")) return;
    const h = setInterval(async () => {
      const r = await fetch(`/api/photo/${session.id}`);
      if (!r.ok) return;
      const d = await r.json();
      setStatus(d.status);
      if (d.status === "failed") setErr(d.error === "unreadable" ? t.unreadable : t.failed);
      if (d.status === "processing") setErr(null);
      if (d.status === "done" && d.result && !reported.current) {
        reported.current = true;
        onRead({ photoId: session.id, answer: d.result.finalAnswer, needsConfirm: d.result.needsConfirm, unreadable: false });
      }
    }, 2000);
    return () => clearInterval(h);
  }, [session, status, onRead]);

  async function upload(f: File) {
    if (!session) return;
    setStatus("processing"); setErr(null);
    const fd = new FormData(); fd.append("photo", f);
    const token = session.url.split("/u/")[1];
    const r = await fetch(`/api/upload/${token}`, { method: "POST", body: fd });
    if (r.status === 413) { setErr(t.tooLarge); setStatus("waiting"); return; }
    if (!r.ok) { setStatus("failed"); setErr(t.failed); return; }
    const d = await r.json();
    if (d.status === "failed") { setStatus("failed"); setErr(d.error === "unreadable" ? t.unreadable : t.failed); }
    // výsledek si vyzvedne polling (jedna cesta pro QR i toto zařízení)
  }

  return (
    <section className="card photo" aria-live="polite">
      <div className="row between"><b className="disp">{t.title}</b><button className="linkbtn" onClick={onClose}>{t.cancel}</button></div>
      {status === "unavailable" && <p className="small">{copy.tutor.unavailable}</p>}
      {err && <p role="alert">{err}</p>}
      {session && (status === "waiting" || status === "failed") && (
        <>
          <p className="small qr-only">{t.qrLead}</p>
          {/* SVG generuje server knihovnou qrcode z naší vlastní URL */}
          <div className="qr qr-only" aria-label="QR kód pro mobil" dangerouslySetInnerHTML={{ __html: session.qrSvg }} />
          <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
          <button className="btn l" onClick={() => fileRef.current?.click()}><span className="qr-only">{t.orHere}</span><span className="here-only">{status === "failed" ? t.retake : t.take}</span></button>
          <p className="small">{status === "waiting" ? `${t.waiting} ` : ""}{t.privacy}</p>
        </>
      )}
      {status === "processing" && <p><span className="spin" aria-hidden /> {t.reading}</p>}
      {status === "expired" && <><p>{t.expired}</p><button className="btn s" onClick={() => setN((x) => x + 1)}>{t.retake}</button></>}
    </section>
  );
}
