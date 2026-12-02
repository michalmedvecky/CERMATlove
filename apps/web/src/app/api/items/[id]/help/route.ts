import { help } from "@/lib/server/learning";
import { handle, json, requireStudent } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await requireStudent();
  const { id } = await ctx.params;
  const level = new URL(req.url).searchParams.get("level") === "explanation" ? "explanation" : "hint";
  return json(await help(decodeURIComponent(id), level));
});
