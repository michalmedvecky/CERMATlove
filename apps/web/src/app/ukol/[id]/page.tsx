import { notFound, redirect } from "next/navigation";
import { currentStudent } from "@/lib/server/identity";
import { publicItem, todaysMix } from "@/lib/server/learning";
import { TaskView } from "@/components/TaskView";
import { llm } from "@/lib/server/llm";
import { storageConfigured } from "@/lib/server/storage";

export const dynamic = "force-dynamic";

export default async function Task({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ z?: string }> }) {
  const s = await currentStudent();
  if (!s?.onboardedAt) redirect("/");
  const id = decodeURIComponent((await params).id);
  const item = await publicItem(id);
  if (!item) notFound();
  const z = (await searchParams).z ?? "mix";
  // Kam po úloze: v mixu další nevyřešená úloha mixu, v tématu další úloha tématu.
  let nextHref = "/";
  if (z === "mix") {
    const next = (await todaysMix(s)).find((m) => !m.done && m.id !== id);
    if (next) nextHref = `/ukol/${encodeURIComponent(next.id)}?z=mix`;
  } else if (z.startsWith("t:")) nextHref = `/procvic/${encodeURIComponent(z.slice(2))}`;
  const ai = !!llm();
  return <TaskView item={item} nextHref={nextHref} features={{ tutor: ai, photo: ai && storageConfigured() }} />;
}
