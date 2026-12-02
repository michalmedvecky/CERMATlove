import { redirect } from "next/navigation";
import { currentStudent } from "@/lib/server/identity";
import { nextInTopic } from "@/lib/server/learning";
import { NODE_LABELS } from "@/copy/cs";
import Link from "next/link";

export const dynamic = "force-dynamic";
export default async function Practice({ params }: { params: Promise<{ node: string }> }) {
  const s = await currentStudent();
  if (!s?.onboardedAt) redirect("/");
  const node = decodeURIComponent((await params).node);
  const id = await nextInTopic(s, node);
  if (id) redirect(`/ukol/${encodeURIComponent(id)}?z=${encodeURIComponent("t:" + node)}`);
  return (<><h1 style={{ fontSize: 26 }}>{NODE_LABELS[node] ?? node}: všechno vyřešený. Aura +100.</h1><p>Další schválené úlohy z tohohle tématu přibudou časem.</p><Link className="btn s" href="/mapa">Zpátky na mapu</Link></>);
}
