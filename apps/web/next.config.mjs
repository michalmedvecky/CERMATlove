import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

/** @type {import('next').NextConfig} */
export default {
  output: "standalone",
  outputFileTracingRoot: join(dirname(fileURLToPath(import.meta.url)), "../../"),
  transpilePackages: ["@cermatlove/core", "@cermatlove/db", "@cermatlove/grading", "@cermatlove/llm"],
  serverExternalPackages: ["postgres", "sharp"],
  poweredByHeader: false,
};
