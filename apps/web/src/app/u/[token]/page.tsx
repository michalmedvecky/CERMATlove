import type { Metadata } from "next";
import { photoByToken, uploadable } from "@/lib/server/photo";
import { UploadForm } from "@/components/UploadForm";
import { copy } from "@/copy/cs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Vyfoť papír · CERMATlove", robots: { index: false } };

/** Mobilní stránka z QR. Nepotřebuje cookie žáka, autorizuje ji jednorázový token. */
export default async function Upload({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = await photoByToken(token);
  const ok = !!row && uploadable(row);
  return (
    <>
      <h1 style={{ fontSize: 26 }}>{copy.photo.uploadTitle}</h1>
      {ok ? <UploadForm token={token} /> : <p>{row?.status === "done" ? copy.photo.uploadDone : copy.photo.uploadExpired}</p>}
    </>
  );
}
