import { config } from "dotenv";
import { fileURLToPath } from "node:url";
config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });
function required(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`${key} is required; run the Phase 1 installer.`);
  return value;
}
export const settings = {
  databaseUrl: required("DATABASE_URL"),
  redisUrl: required("REDIS_URL"),
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:3010",
  port: Number(process.env.PORT || 5010),
};
