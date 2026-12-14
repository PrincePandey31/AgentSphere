import express, { type ErrorRequestHandler, type Router } from "express";
import helmet from "helmet";
import cors from "cors";
import { randomUUID } from "node:crypto";
export type Checks = { database: () => Promise<boolean>; redis: () => Promise<boolean> };
export function createApp(checks: Checks, frontendUrl = "http://localhost:3010", routes?: Router) {
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    const requestId = randomUUID();
    res.setHeader("X-Request-ID", requestId);
    const started = Date.now();
    res.on("finish", () => {
      if (process.env.NODE_ENV !== "test") console.log(JSON.stringify({ requestId, method: req.method, path: req.path, status: res.statusCode, elapsedMs: Date.now() - started }));
    });
    next();
  });
  app.use(helmet());
  app.use(cors({ origin: [frontendUrl, "http://127.0.0.1:3010"] }));
  app.use("/api/v1", (_req, res, next) => { res.setHeader("Cache-Control", "no-store"); next(); });
  app.use(express.json({ limit: "64kb" }));
  app.get("/", (_, res) => res.json({ name: "AgentSphere", phase: 5, version: "0.5.0" }));
  app.get("/health", (_, res) => res.json({ status: "healthy", service: "agentsphere-api" }));
  app.get("/ready", async (_, res) => {
    const results = await Promise.allSettled([checks.database(), checks.redis()]);
    const [database, redis] = results.map(result => result.status === "fulfilled" && result.value === true);
    const ready = database && redis;
    res.status(ready ? 200 : 503).json({ status: ready ? "ready" : "not_ready", checks: { database, redis } });
  });
  if (process.env.AGENTSPHERE_PUBLIC_DEMO === "true") {
    app.post("/api/v1/auth/register", (_, res) => {
      res.status(403).json({ error: { code: "REGISTRATION_DISABLED", message: "Public demo registration is disabled" } });
    });
  }
  if (routes) app.use("/api/v1", routes);
  app.use((_, res) => res.status(404).json({ error: { code: "NOT_FOUND", message: "Endpoint not found" } }));
  const errors: ErrorRequestHandler = (err, _req, res, _next) => {
    const status = err.status === 400 || err.status === 413 ? err.status : 500;
    res.status(status).json({ error: { code: status === 400 ? "INVALID_JSON" : status === 413 ? "PAYLOAD_TOO_LARGE" : "INTERNAL_ERROR", message: status === 400 ? "Invalid request body" : status === 413 ? "Request body too large" : "Unexpected server error" } });
  };
  app.use(errors);
  return app;
}
