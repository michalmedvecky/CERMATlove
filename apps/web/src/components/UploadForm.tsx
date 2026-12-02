"use client";
import { useRef, useState } from "react";
import { copy } from "@/copy/cs";
import { Bodik } from "./Bodik";

const t = copy.photo;
export function UploadForm({ token }: { token: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "unreadable" | "error" | "expired" | "large">("idle");
  const [preview, setPreview] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);

  async function upload(f: File) {
    setPreview(URL.createObjectURL(f));
    setState("busy");
    const fd = new FormData(); fd.append("photo", f);
    const r = await fetch(`/api/upload/${token}`, { method: "POST", body: fd });
    if (r.status === 413) return setState("large");
    if (r.status === 410 || r.status === 404) return setState("expired");
    if (!r.ok) return setState("error");
    const d = await r.json();
    setState(d.status === "done" ? "done" : d.error === "unreadable" ? "unreadable" : "error");
  }

  return (
    <>
      <p>{t.uploadLead}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {preview && <img src={preview} alt="" style={{ width: "100%", borderRadius: 16, border: "2px solid var(--line)" }} />}
      <input ref={ref} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
      {state === "busy" && <p role="status"><span className="spin" aria-hidden /> {t.uploading}</p>}
      {state === "done" && <div className="result ok" role="status"><Bodik mood="hype" size={56} /><b>{t.uploadDone}</b></div>}
      {state === "unreadable" && <p role="alert">{t.uploadUnreadable}</p>}
      {state === "error" && <p role="alert">{t.failed}</p>}
      {state === "large" && <p role="alert">{t.tooLarge}</p>}
      {state === "expired" && <p role="alert">{t.uploadExpired}</p>}
      {(state === "idle" || state === "unreadable" || state === "error" || state === "large") && (
        <button className="btn p" onClick={() => ref.current?.click()}>{state === "idle" ? t.take : t.retake}</button>
      )}
      <p className="small">{t.privacy}</p>
    </>
  );
}
