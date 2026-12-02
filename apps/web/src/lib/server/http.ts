import "server-only";
import { NextResponse } from "next/server";
import { currentStudent } from "./identity";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "cache-control": "no-store" } });
export async function requireStudent() {
  const s = await currentStudent();
  if (!s) throw json({ error: "no_device" }, 401);
  return s;
}
export function handle<T extends unknown[]>(fn: (...a: T) => Promise<Response>) {
  return async (...a: T) => {
    try { return await fn(...a); } catch (e) { if (e instanceof Response) return e; console.error(e); return json({ error: "server_error" }, 500); }
  };
}
