import { createApp } from "./app.js";
import { db, redis, checkDatabase, checkRedis } from "./infrastructure.js";
import { settings } from "./config.js";
const app = createApp({ database: checkDatabase, redis: checkRedis }, settings.frontendUrl);
const server = app.listen(settings.port, "127.0.0.1", () => console.log(`AgentSphere API: http://127.0.0.1:${settings.port}`));
let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  const deadline = setTimeout(() => process.exit(1), 5000).unref();
  server.close(async () => {
    try { redis.disconnect(); await db.$disconnect(); clearTimeout(deadline); process.exit(0); }
    catch { process.exit(1); }
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
