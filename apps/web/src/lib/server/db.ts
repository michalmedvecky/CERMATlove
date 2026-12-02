import "server-only";
import { connect, type Db } from "@cermatlove/db";

const g = globalThis as unknown as { __cl_db?: Db };
export function db(): Db {
  if (!g.__cl_db) g.__cl_db = connect().db;
  return g.__cl_db;
}
