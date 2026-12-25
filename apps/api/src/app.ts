import express, { type Request, type Response } from "express";
import { checkDatabaseConnection } from "./config/db.js";
import { logger } from "./config/logger.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { bookingsRouter } from "./modules/bookings/bookings.routes.js";
import { eventsRouter } from "./modules/events/events.routes.js";
import { paymentsRouter } from "./modules/payments/payments.routes.js";
import { roleRequestsRouter } from "./modules/role-requests/role-requests.routes.js";

export const app = express();

app.disable("x-powered-by");

// Lightweight CORS middleware supporting comma-separated origins in CORS_ORIGIN
const allowedOrigins = (process.env.CORS_ORIGIN ?? "http://localhost:5173")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use((req: Request, res: Response, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
});

app.use(express.json());

app.get("/health", async (_req: Request, res: Response) => {
  try {
    await checkDatabaseConnection();
    res.status(200).json({
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    logger.error({ err }, "Health check failed: database unreachable");
    res.status(503).json({
      status: "error",
      database: "disconnected",
      timestamp: new Date().toISOString(),
    });
  }
});

app.use("/api/auth", authRouter);
app.use("/api/events", eventsRouter);
app.use("/api/bookings", bookingsRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/role-requests", roleRequestsRouter);

app.use((_req: Request, res: Response) => {
  res.status(404).json({
    error: "Not Found",
  });
});

app.use(errorHandler);
