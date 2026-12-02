import { migrate } from "drizzle-orm/postgres-js/migrator";
import { connect } from "./index";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const { db, close } = connect();
await migrate(db, { migrationsFolder: join(dirname(fileURLToPath(import.meta.url)), "migrations") });
await close();
console.log("migrations applied");
