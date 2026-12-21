import pino from "pino";
import { env } from "./env.js";

const loggerOptions: pino.LoggerOptions = {
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "*.password",
      "*.password_hash",
      "*.token",
      "*.accessToken",
      "*.JWT_SECRET",
      "*.PDF_SIGNING_SECRET",
      "*.MIDTRANS_SERVER_KEY",
    ],
    censor: "[REDACTED]",
  },
  base: {
    service: "ticketing-api",
    env: env.NODE_ENV,
  },
};

if (env.NODE_ENV === "development") {
  loggerOptions.transport = {
    target: "pino-pretty",
    options: {
      colorize: true,
      translateTime: "SYS:standard",
      ignore: "pid,hostname",
    },
  };
}

export const logger = pino(loggerOptions);
