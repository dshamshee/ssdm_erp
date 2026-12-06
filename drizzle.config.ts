import "dotenv/config";
import { defineConfig } from "drizzle-kit";

const dbUrl = (process.env.DATABASE_URL || "").replace("-pooler.", ".");

export default defineConfig({
  out: "./drizzle",
  schema: "./lib/db/schema/*",
  dialect: "postgresql",
  dbCredentials: { url: dbUrl },
});
