import { PrismaPg } from "@prisma/adapter-pg";
import { Redis } from "ioredis";
import { PrismaClient } from "./generated/prisma/client.js";
import { settings } from "./config.js";
export const db = new PrismaClient({ adapter: new PrismaPg({
  connectionString: settings.databaseUrl, max: 5,
  connectionTimeoutMillis: 2500, statement_timeout: 2500,
}) });
export const redis = new Redis(settings.redisUrl, {
  lazyConnect: true, connectTimeout: 2000, commandTimeout: 2000,
  maxRetriesPerRequest: 0, enableOfflineQueue: false,
  retryStrategy: (attempt) => Math.min(attempt * 250, 3000),
});
redis.on("error", () => {});
export async function checkDatabase(): Promise<boolean> {
  try { await db.$queryRaw`SELECT 1`; return true; } catch { return false; }
}
export async function checkRedis(): Promise<boolean> {
  try {
    if (redis.status === "wait") await redis.connect();
    if (redis.status !== "ready") return false;
    return await redis.ping() === "PONG";
  } catch { return false; }
}
