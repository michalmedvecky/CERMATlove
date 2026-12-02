import { createStudent, currentStudent } from "@/lib/server/identity";
import { handle, json } from "@/lib/server/http";

export const dynamic = "force-dynamic";
/** První spuštění: vytvoří anonymního žáka, nastaví cookie, vrátí záchranný kód (jen teď, jednou). */
export const POST = handle(async () => {
  if (await currentStudent()) return json({ error: "already_registered" }, 409);
  const { recovery } = await createStudent();
  return json({ recovery });
});
