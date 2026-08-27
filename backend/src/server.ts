import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import apiRouter from "./routes/api";
import { verifyConnection, getLastConnectionError, closeDriver } from "./config/db";

const app = express();
const PORT = Number(process.env.PORT ?? 4000);

app.use(cors({ origin: process.env.CORS_ORIGIN ?? "*" }));
app.use(express.json());

// Health check reports live DB connectivity, not just "server process is up" —
// the frontend uses this to show a clear "database unreachable" state instead
// of failing silently on every subsequent request.
app.get("/api/health", async (_req, res) => {
  const status = await verifyConnection();
  res.status(status.ok ? 200 : 503).json({
    server: "ok",
    database: status.ok ? "connected" : "unreachable",
    error: status.error,
  });
});

app.use("/api", apiRouter);

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Central error handler: distinguishes "CognoDB is unreachable" from generic bugs
// so the client can render an actionable message instead of a stack trace.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = err instanceof Error ? err.message : "Unexpected server error";
  const isDbError =
    /ServiceUnavailable|SessionExpired|Neo4jError|ECONNREFUSED|connect/i.test(message);

  console.error("[LagosRoute API error]", message);

  res.status(isDbError ? 503 : 500).json({
    error: isDbError
      ? "The database is currently unreachable. Please try again shortly."
      : "Something went wrong processing that request.",
    detail: process.env.NODE_ENV === "production" ? undefined : message,
  });
});

async function start() {
  const status = await verifyConnection();
  if (!status.ok) {
    console.warn(
      `⚠️  Could not reach CognoDB at startup: ${status.error ?? getLastConnectionError()}\n` +
        "   The server will still start, but every /api request will return 503 until the database is reachable.\n" +
        "   Check COGNODB_URI / COGNODB_USER / COGNODB_PASSWORD in your .env file."
    );
  } else {
    console.log("✅ Connected to CognoDB");
  }

  app.listen(PORT, () => {
    console.log(`🚀 LagosRoute API listening on http://localhost:${PORT}`);
  });
}

start();

process.on("SIGINT", async () => {
  await closeDriver();
  process.exit(0);
});
