import { app } from "./app.js";
import { closeDatabasePool } from "./config/db.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, "API server started");
});

function shutdown(signal: string): void {
  logger.info({ signal }, "Shutdown signal received, closing server...");
  server.close(async () => {
    try {
      await closeDatabasePool();
      logger.info("PostgreSQL pool closed cleanly");
      process.exit(0);
    } catch (err) {
      logger.error({ err }, "Error while closing PostgreSQL pool");
      process.exit(1);
    }
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
