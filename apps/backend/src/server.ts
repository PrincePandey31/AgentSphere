import {startWorker} from './modules/execution.js';
import {callGateway} from './modules/knowledge.js';
import { createApp } from "./app.js";
import { db, redis, checkDatabase, checkRedis } from "./infrastructure.js";
import { settings } from "./config.js";
import { createPlatformRouter } from "./modules/platform.js";
const jwtKey = process.env.AUTH_JWT_SECRET || "";
const encryptionKey = process.env.AUTH_ENCRYPTION_KEY || "";
if (!/^[a-f0-9]{64}$/.test(jwtKey) || !/^[a-f0-9]{64}$/.test(encryptionKey)) throw new Error("Run the Phase 2 installer to configure auth secrets.");
const app = createApp({ database: checkDatabase, redis: checkRedis }, settings.frontendUrl, createPlatformRouter(db, jwtKey, encryptionKey));
const server = app.listen(settings.port, process.env.API_BIND_HOST || "127.0.0.1", () => console.log(`AgentSphere API: http://127.0.0.1:${settings.port}`));
const stopWorker = startWorker(db,callGateway);
let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  stopWorker();
  const deadline = setTimeout(() => process.exit(1), 5000).unref();
  server.close(async () => {
    try { redis.disconnect(); await db.$disconnect(); clearTimeout(deadline); process.exit(0); }
    catch { process.exit(1); }
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
