import winston from "winston";
import path from "path";
import fs from "fs";
import config from "../../config/index";

const { combine, timestamp, errors, json, printf, colorize, align, splat } =
  winston.format;

// Create logs directory if it doesn't exist
const LOGS_DIR = "logs";
if (!fs.existsSync(LOGS_DIR)) {
  fs.mkdirSync(LOGS_DIR, { recursive: true });
}

// Color scheme for different log levels
const levelColors = {
  error: "red",
  warn: "yellow",
  info: "green",
  debug: "blue",
  http: "magenta",
  verbose: "cyan",
  silly: "grey",
};

winston.addColors(levelColors);

// Clean development format - structured and readable
const devFormat = printf(({ level, message, timestamp, stack, ...meta }) => {
  const ts = new Date(timestamp as string).toLocaleString("id-ID", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  let log = `${ts} │ ${level.toUpperCase().padEnd(5)} │ ${message}`;

  // Add stack trace for errors (with cleaner formatting)
  if (stack && typeof stack === "string") {
    const cleanStack = stack
      .split("\n")
      .filter((line: string) => !line.includes("node_modules"))
      .slice(0, 5) // Limit stack trace lines
      .join("\n      ");
    log += `\n      ${cleanStack}`;
  }

  // Add metadata in a clean, structured way
  if (Object.keys(meta).length > 0) {
    // Remove common fields that are not useful for display
    const cleanMeta = Object.fromEntries(
      Object.entries(meta).filter(
        ([key]) => !["timestamp", "level", "message", "splat"].includes(key)
      )
    );

    if (Object.keys(cleanMeta).length > 0) {
      const metaStr = JSON.stringify(cleanMeta, null, 2)
        .split("\n")
        .map((line: string, index: number) =>
          index === 0 ? `      📋 ${line}` : `         ${line}`
        )
        .join("\n");
      log += `\n${metaStr}`;
    }
  }

  return log;
});

// Production format - compact JSON for log aggregation
const prodFormat = combine(timestamp(), errors({ stack: true }), json());

// File rotation options
const fileOptions = {
  maxsize: 10 * 1024 * 1024, // 10MB
  maxFiles: 10,
  tailable: true,
};

// Extended logger interface with additional methods
interface ExtendedLogger extends winston.Logger {
  logError(error: Error, context?: Record<string, any>): void;
  logRequest(req: any): void;
  logPerformance(
    label: string,
    startTime: number,
    metadata?: Record<string, any>
  ): void;
  logTransaction(action: string, data: Record<string, any>): void;
  logBusinessLogic(event: string, data: Record<string, any>): void;
  logSecurity(event: string, data: Record<string, any>): void;
}

// Create logger instance
const logger = winston.createLogger({
  level: config.env === "development" ? "debug" : "info",

  format: combine(
    timestamp(),
    errors({ stack: true }),
    splat() // Support for string interpolation
  ),

  transports: [
    // Console output - different formats for dev/prod
    new winston.transports.Console({
      format:
        config.env === "development"
          ? combine(colorize({ all: true }), devFormat)
          : prodFormat,
      handleExceptions: true,
      handleRejections: true,
    }),

    // Error log file - only errors and above
    new winston.transports.File({
      filename: path.join(LOGS_DIR, "error.log"),
      level: "error",
      format: combine(timestamp(), errors({ stack: true }), json()),
      ...fileOptions,
    }),

    // Application log file - info and above
    new winston.transports.File({
      filename: path.join(LOGS_DIR, "app.log"),
      level: "info",
      format: combine(timestamp(), errors({ stack: true }), json()),
      ...fileOptions,
    }),

    // Debug log file - only in development
    ...(config.env === "development"
      ? [
          new winston.transports.File({
            filename: path.join(LOGS_DIR, "debug.log"),
            level: "debug",
            format: combine(timestamp(), errors({ stack: true }), json()),
            ...fileOptions,
          }),
        ]
      : []),

    // Audit log file - business events
    new winston.transports.File({
      filename: path.join(LOGS_DIR, "audit.log"),
      level: "info",
      format: combine(
        timestamp(),
        winston.format((info) => {
          // Only log audit-worthy events
          return (info as any).audit === true ? info : false;
        })(),
        json()
      ),
      ...fileOptions,
    }),
  ],

  // Exception and rejection handling
  exceptionHandlers: [
    new winston.transports.Console({
      format: combine(
        timestamp(),
        colorize(),
        printf(({ timestamp, level, message, stack }) => {
          const ts = new Date(timestamp as string).toLocaleString("id-ID");
          return `${ts} │ ${level.toUpperCase()} │ UNCAUGHT EXCEPTION: ${message}\n${
            stack || ""
          }`;
        })
      ),
    }),
    new winston.transports.File({
      filename: path.join(LOGS_DIR, "exceptions.log"),
      format: combine(timestamp(), json()),
    }),
  ],

  rejectionHandlers: [
    new winston.transports.Console({
      format: combine(
        timestamp(),
        colorize(),
        printf(({ timestamp, level, message, stack }) => {
          const ts = new Date(timestamp as string).toLocaleString("id-ID");
          return `${ts} │ ${level.toUpperCase()} │ UNHANDLED REJECTION: ${message}\n${
            stack || ""
          }`;
        })
      ),
    }),
    new winston.transports.File({
      filename: path.join(LOGS_DIR, "rejections.log"),
      format: combine(timestamp(), json()),
    }),
  ],

  // Exit on error only in production
  exitOnError: config.env === "production",
}) as ExtendedLogger;

// Add helper methods to the logger instance
logger.logError = function (error: Error, context = {}) {
  this.error({
    message: error.message,
    stack: error.stack,
    name: error.name,
    code: (error as any).code,
    statusCode: (error as any).statusCode,
    ...context,
  });
};

logger.logRequest = function (req: any) {
  this.info("HTTP Request", {
    method: req.method,
    url: req.originalUrl || req.url,
    ip: req.ip || req.connection?.remoteAddress,
    userAgent: req.get("User-Agent"),
    userId: req.user?.id,
    correlationId: req.correlationId,
    audit: true, // Mark for audit log
  });
};

logger.logPerformance = function (
  label: string,
  startTime: number,
  metadata = {}
) {
  const duration = Date.now() - startTime;
  const level = duration > 1000 ? "warn" : duration > 500 ? "info" : "debug";

  this[level as keyof winston.Logger](`⏱️  ${label} completed`, {
    duration: `${duration}ms`,
    performanceLabel: label,
    slow: duration > 1000,
    ...metadata,
  });
};

logger.logTransaction = function (action: string, data: Record<string, any>) {
  this.info(`💰 Transaction ${action}`, {
    action,
    transactionId: data.transactionId,
    userId: data.userId,
    amount: data.amount,
    type: data.type,
    balanceId: data.balanceId,
    goalId: data.goalId,
    audit: true, // Mark for audit log
    category: "transaction",
  });
};

logger.logBusinessLogic = function (event: string, data: Record<string, any>) {
  this.info(`📊 Business Event: ${event}`, {
    event,
    ...data,
    audit: true, // Mark for audit log
    category: "business_logic",
  });
};

logger.logSecurity = function (event: string, data: Record<string, any>) {
  this.warn(`🔒 Security Event: ${event}`, {
    event,
    ...data,
    audit: true, // Mark for audit log
    category: "security",
  });
};

// Add request correlation middleware helper (standalone function)
export const addRequestCorrelation = (req: any, res: any, next: any) => {
  req.correlationId =
    req.headers["x-correlation-id"] ||
    `req_${Date.now()}_${Math.random().toString(36).substring(7)}`;

  res.setHeader("X-Correlation-ID", req.correlationId);
  next();
};

// Graceful shutdown handling
const gracefulShutdown = (signal: string) => {
  logger.info(`📴 Received ${signal}, shutting down gracefully...`);
  logger.end();

  setTimeout(() => {
    console.log("⚠️  Forced shutdown due to timeout");
    process.exit(1);
  }, 5000);
};

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

// Log startup info
logger.info("🚀 Logger initialized", {
  environment: config.env,
  level: logger.level,
  logDirectory: LOGS_DIR,
  version: process.version,
  pid: process.pid,
});

export default logger;
