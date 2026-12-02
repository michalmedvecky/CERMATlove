import Link from "next/link";
import { redirect } from "next/navigation";
import { currentStudent } from "@/lib/server/identity";
import { Settings } from "@/components/Settings";
import { copy } from "@/copy/cs";
import { linkedParents } from "@/lib/server/parent";

export const dynamic = "force-dynamic";
export default async function SettingsPage() {
  const s = await currentStudent();
  if (!s?.onboardedAt) redirect("/");
  return (<><div className="top"><Link href="/">← Domů</Link></div><h1 style={{ fontSize: 28 }}>{copy.settings.title}</h1><Settings examDate={s.examDate} dailyGoal={s.dailyGoal} targetPoints={s.targetPoints} parentsLinked={await linkedParents(s.id)} parentUrl={`${(process.env.PUBLIC_BASE_URL ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "") || "tento web"}/rodic`} /></>);
}
