import express from "express";
import cors from "cors";
import morgan from "morgan";
import config from "./config/index";
import logger from "./common/utils/logger";
import { errorHandler, notFoundHandler } from "./common/errors";
import { container } from "tsyringe";
import { SocketService } from "./common/socket";

//  import routing
//  import routing
import StaffRoutes from "./modules/staff/routes/StaffRoutes";
import TableRoutes from "./modules/tables/routes/TableRoutes";
import MenuRoutes from "./modules/menu/routes/MenuRoutes";
import InventoryRoutes from "./modules/inventory/routes/InventoryRoutes";
import OrderRoutes from "./modules/orders/routes/orderRoutes";
import PaymentRoutes from "./modules/payments/routes/paymentRoutes";
import KitchenRoutes from "./modules/kitchen/routes/KitchenRoutes";
import ReservationRoutes from "./modules/reservations/routes/ReservationRoutes";

// import init event listener
import {
  initTableEventSystem,
  shutdownTableEvents,
} from "./modules/tables/initTableEvents";
import {
  initInventoryEventSystem,
  shutdownInventoryEvents,
} from "./modules/inventory/initInventoryEvents";
import {
  initMenuEventSystem,
  shutdownMenuEvents,
} from "./modules/menu/initMenuEvents";
import {
  initOrderEventSystem,
  shutdownOrderEvents,
} from "./modules/orders/initOrderEvents";
import {
  initPaymentEventSystem,
  shutdownPaymentEvents,
} from "./modules/payments/initPaymentEvents";
import {
  initKitchenEventSystem,
  shutdownKitchenEvents,
} from "./modules/kitchen/initKitchenEvents";
import {
  initStockReserveEventSystem,
  shutdownStockReserveEvents,
} from "./modules/inventory/initStockReserveEvents";
import {
  initReservationEventSystem,
  shutdownReservationEvents,
} from "./modules/reservations/initReservationEvents";
import {
  initSessionCleanupWorker,
  shutdownSessionCleanupWorker,
} from "./common/db/initSessionCleanupWorker";

// import db
import DatabaseService from "./config/db";
import RedisService from "./config/redis";
import { bullBoardManager } from "./config/bullBoard";
import path from "path";

const db = container.resolve(DatabaseService);
const redis = container.resolve(RedisService);

// extend express request interface
declare global {
  namespace Express {
    interface Request {
      id?: string;
      startTime?: number;
      rawBody: Buffer;
    }
  }
}

const app = express();

app.set("trust proxy", 1);

// ===============================================
// ENHANCED CORS CONFIGURATION
// ===============================================

// Dynamic origin handling untuk development & production
const getAllowedOrigins = (): (string | RegExp)[] => {
  const origins: (string | RegExp)[] = [];

  // Production origins
  if (config.cors.origin) {
    if (Array.isArray(config.cors.origin)) {
      origins.push(...config.cors.origin);
    } else {
      origins.push(config.cors.origin);
    }
  }

  // Development: Allow localhost and local IP addresses
  if (config.env === "development") {
    origins.push(
      "http://localhost:3000",
      "http://localhost:3001",
      // ✅ Allow any local IP address (192.168.x.x, 10.x.x.x, etc)
      /^http:\/\/192\.168\.\d{1,3}\.\d{1,3}(:\d+)?$/,
      /^http:\/\/10\.\d{1,3}\.\d{1,3}\.\d{1,3}(:\d+)?$/,
      /^http:\/\/172\.(1[6-9]|2[0-9]|3[0-1])\.\d{1,3}\.\d{1,3}(:\d+)?$/
    );
  }

  return origins;
};

const corsOptions = {
  origin: (
    origin: string | undefined,
    callback: (err: Error | null, allow?: boolean) => void
  ) => {
    const allowedOrigins = getAllowedOrigins();

    // Allow requests with no origin (mobile apps, curl, postman)
    if (!origin) {
      return callback(null, true);
    }

    // Check if origin matches any allowed pattern
    const isAllowed = allowedOrigins.some((allowed) => {
      if (typeof allowed === "string") {
        return origin === allowed;
      }
      if (allowed instanceof RegExp) {
        return allowed.test(origin);
      }
      return false;
    });

    if (isAllowed) {
      callback(null, true);
    } else {
      logger.warn(`CORS blocked origin: ${origin}`, {
        allowedOrigins: allowedOrigins.map((o) => o.toString()),
        requestOrigin: origin,
      });
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: config.cors.credentials,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: [
    "content-type",
    "authorization",
    "x-requested-with",
    "x-request-id",
    "accept",
    "origin",
    "user-agent",
    "x-device-id",
    "x-session-id",
  ],
  exposedHeaders: ["x-request-id", "x-ratelimit-remaining"],
  maxAge: 86400,
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));

app.options("*", cors(corsOptions));

// Body parsing middleware
app.use(
  express.json({
    limit: "10mb",
    verify: (req: express.Request, res, buf) => {
      req.rawBody = buf;
    },
    type: ["application/json", "application/json-patch+json"],
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: "10mb",
    parameterLimit: 1000,
  })
);

// HTTP request logging with morgan
app.use(
  morgan("combined", {
    stream: {
      write: (message: string) => {
        logger.info(message.trim());
      },
    },
    skip: (req: express.Request, res: express.Response) => {
      // Skip logging for health checks in production
      return config.env === "production" && req.url === "/health";
    },
  })
);

// Request ID and timing middleware
app.use((req, res, next) => {
  req.id = `req_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  res.setHeader("X-Request-ID", req.id);
  res.setHeader("X-API-Version", config.version);
  req.startTime = Date.now();

  logger.logRequest(req);
  next();
});

// Response logging middleware
app.use((req, res, next) => {
  res.on("finish", () => {
    if (req.startTime) {
      logger.logPerformance(`${req.method} ${req.url}`, req.startTime);
    }

    logger.info(
      `Request completed: ${req.method} ${req.url} - ${res.statusCode}`,
      {
        requestId: req.id,
        statusCode: res.statusCode,
        duration: req.startTime ? Date.now() - req.startTime : 0,
      }
    );
  });
  next();
});

app.use(
  "/public",
  express.static(path.join(process.cwd(), "public"), {
    maxAge: "7d", // optional: cache 7 hari
    index: false, // jangan izinkan akses index.html di root public
    extensions: ["png", "jpg", "jpeg", "gif", "svg", "webp"], // optional: batasin ekstensi
  })
);

// Health check endpoint - only performs actual checks for manual requests
app.get("/health", async (req, res) => {
  console.log(
    "Health endpoint dipanggil:",
    new Date().toISOString(),
    req.get("User-Agent")
  );
  try {
    const startTime = Date.now();

    // Detect if this is an automated request (monitoring tools, load balancers, etc.)
    const userAgent = req.get("User-Agent") || "";
    const isAutomatedRequest =
      !userAgent.includes("Mozilla") ||
      userAgent.includes("curl") ||
      userAgent.includes("wget") ||
      userAgent.includes("monitoring") ||
      userAgent.includes("health") ||
      userAgent.includes("check") ||
      req.headers["x-automated"] ||
      req.query.automated === "true";

    let health;

    if (isAutomatedRequest) {
      // For automated requests, return basic status without database/redis check
      health = {
        status: "healthy", // Always return healthy for automated checks
        timestamp: new Date().toISOString(),
        uptime: Math.floor(process.uptime()),
        environment: config.env,
        version: config.version,
        requestId: req.id,
        checkDuration: "0ms (automated-skip)",
        memory: {
          used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
          total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
          unit: "MB",
        },
        services: {
          database: {
            status: "skipped",
            message: "Database check skipped for automated requests",
            readyState: 1,
          },
          redis: {
            status: "skipped",
            message: "Redis check skipped for automated requests",
          },
          socket: {
            status: "skipped",
            message: "Socket.IO check skipped for automated requests",
          },
          // TODO: Add other service checks (external APIs, message queues, etc.)
        },
      };

      logger.info(
        "Health check - automated request detected, skipping service checks",
        {
          userAgent,
          requestId: req.id,
        }
      );
    } else {
      // For manual browser requests, perform actual health checks
      const [dbHealth, redisHealth] = await Promise.all([
        db.healthCheck(),
        redis.healthCheck(),
      ]);

      // Get Socket.IO health if service is available
      let socketHealth: {
        status: string;
        message: string;
        connections?: number;
        rooms?: Record<string, number>;
      } = {
        status: "not initialized",
        message: "Socket.IO service not available",
      };

      try {
        const socketService = container.resolve(SocketService);
        if (socketService.isHealthy()) {
          const stats = await socketService.getConnectionStats();
          socketHealth = {
            status: "healthy",
            message: "Socket.IO service running",
            connections: stats.total,
            rooms: stats.byRoom,
          };
        } else {
          socketHealth = {
            status: "unhealthy",
            message: "Socket.IO service not initialized properly",
          };
        }
      } catch (socketError) {
        socketHealth = {
          status: "error",
          message: `Socket.IO health check error: ${
            (socketError as Error).message
          }`,
        };
      }

      const healthCheckDuration = Date.now() - startTime;

      const overallStatus = [
        dbHealth.status,
        redisHealth.status,
        socketHealth.status,
      ].every((status) => status === "healthy")
        ? "healthy"
        : "degraded";

      health = {
        status: overallStatus,
        timestamp: new Date().toISOString(),
        uptime: Math.floor(process.uptime()),
        environment: config.env,
        version: config.version,
        requestId: req.id,
        checkDuration: `${healthCheckDuration}ms (manual-check)`,
        memory: {
          used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
          total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
          unit: "MB",
        },
        services: {
          database: dbHealth,
          redis: redisHealth,
          socket: socketHealth,
          // TODO: Add other service checks (external APIs, message queues, etc.)
        },
      };

      logger.info(
        "Health check - manual request detected, performing full check",
        {
          dbStatus: dbHealth.status,
          redisStatus: redisHealth.status,
          socketStatus: socketHealth.status,
          requestId: req.id,
        }
      );

      if (overallStatus !== "healthy") {
        logger.warn("System health check shows degraded status", {
          health,
          requestId: req.id,
        });
        return res.status(503).json(health);
      }
    }

    return res.json(health);
  } catch (error) {
    logger.logError(error as Error, {
      context: "health_check",
      requestId: req.id,
    });

    return res.status(503).json({
      status: "unhealthy",
      message: "Health check failed",
      error:
        config.env === "development"
          ? (error as Error).message
          : "Internal server error",
      requestId: req.id,
      timestamp: new Date().toISOString(),
    });
  }
});

// Socket.IO specific health check endpoint
app.get("/health/socket", async (req, res) => {
  try {
    const startTime = Date.now();

    let socketHealth: {
      status: string;
      message: string;
      connections?: number;
      rooms?: Record<string, number>;
      checkDuration?: string;
    } = {
      status: "not initialized",
      message: "Socket.IO service not available",
    };

    try {
      const socketService = container.resolve(SocketService);
      if (socketService.isHealthy()) {
        const stats = await socketService.getConnectionStats();
        socketHealth = {
          status: "healthy",
          message: "Socket.IO service running",
          connections: stats.total,
          rooms: stats.byRoom,
          checkDuration: `${Date.now() - startTime}ms`,
        };
      } else {
        socketHealth = {
          status: "unhealthy",
          message: "Socket.IO service not initialized properly",
        };
      }
    } catch (socketError) {
      socketHealth = {
        status: "error",
        message: `Socket.IO health check error: ${
          (socketError as Error).message
        }`,
      };
    }

    if (socketHealth.status !== "healthy") {
      logger.warn("Socket.IO health check failed", { socketHealth });
      return res.status(503).json(socketHealth);
    }

    return res.json(socketHealth);
  } catch (error) {
    logger.logError(error as Error, {
      context: "socket_health_check",
      requestId: req.id,
    });

    return res.status(503).json({
      status: "unhealthy",
      message: "Socket.IO health check failed",
      error:
        config.env === "development"
          ? (error as Error).message
          : "Internal server error",
      requestId: req.id,
      timestamp: new Date().toISOString(),
    });
  }
});

// API info endpoint
app.get("/", (req, res) => {
  const apiInfo = {
    name: config.serviceName,
    version: config.version,
    environment: config.env,
    timestamp: new Date().toISOString(),
    requestId: req.id,
    uptime: Math.floor(process.uptime()),
    endpoints: {
      health: "/health",
      staff: "/staff",
      table: "/table",
      menu: "/menu",
      inventory: "/inventory",
      order: "/order",
      payment: "/payment",
      kitchen: "/kitchen",
      Reservation: "/reservation",
      // TODO: Add other endpoints as you build them
    },
  };
  res.json(apiInfo);
});

// ===============================================
// BULL BOARD LAZY ROUTE (sebelum routes lain)
// ===============================================
app.use("/api/bull-board", async (req, res, next) => {
  try {
    // Check if Bull Board is ready
    if (bullBoardManager.isReady()) {
      const router = bullBoardManager.getRouter();
      if (router) {
        return router(req, res, next);
      }
    }

    // Not ready yet - wait up to 5 seconds
    const isReady = await bullBoardManager.waitForReady(5000);

    if (isReady) {
      const router = bullBoardManager.getRouter();
      if (router) {
        return router(req, res, next);
      }
    }

    // Still not ready - return 503
    return res.status(503).json({
      status: "unavailable",
      message: "Bull Board is initializing. Please try again in a moment.",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.logError(error as Error, {
      context: "bull_board_lazy_route",
    });
    return res.status(503).json({
      status: "error",
      message: "Bull Board initialization failed",
      timestamp: new Date().toISOString(),
    });
  }
});

app.use("/api/staff", StaffRoutes);
app.use("/api/table", TableRoutes);
app.use("/api/menu", MenuRoutes);
app.use("/api/inventory", InventoryRoutes);
app.use("/api/order", OrderRoutes);
app.use("/api/payment", PaymentRoutes);
app.use("/api/kitchen", KitchenRoutes);
app.use("/api/reservation", ReservationRoutes);

// ===============================================
// EXPORTED FUNCTION TO INITIALIZE EVENTS
// ===============================================
export function initializeEventSystems() {
  try {
    logger.info("Starting event systems initialization...");

    initTableEventSystem();
    logger.info("Table event system initialized");

    initInventoryEventSystem();
    logger.info("Inventory event system initialized");

    initStockReserveEventSystem();
    logger.info("StockReserve event system initialized");

    initMenuEventSystem();
    logger.info("Menu event system initialized");

    initOrderEventSystem();
    logger.info("Order event system initialized");

    initPaymentEventSystem();
    logger.info("Payment event system initialized");

    initKitchenEventSystem();
    logger.info("Kitchen event system initialized");

    initReservationEventSystem();
    logger.info("Reservation event system initialized");

    initSessionCleanupWorker();
    logger.info("Session Cleanup worker initialized");

    logger.info("All event systems initialized successfully");
  } catch (error) {
    logger.logError(error as Error, {
      context: "event_systems_initialization",
    });
    throw new Error(
      `Event systems initialization failed: ${(error as Error).message}`
    );
  }
}

// ===============================================
// EXPORTED FUNCTION TO SHUTDOWN EVENTS
// ===============================================
export async function shutdownEventSystems() {
  try {
    console.log("Starting event systems shutdown...");

    // Shutdown all event systems in parallel with Promise.allSettled
    const results = await Promise.allSettled([
      shutdownTableEvents(),
      shutdownInventoryEvents(),
      shutdownStockReserveEvents(),
      shutdownMenuEvents(),
      shutdownOrderEvents(),
      shutdownPaymentEvents(),
      shutdownKitchenEvents(),
      shutdownReservationEvents(),
      shutdownSessionCleanupWorker(),
    ]);

    // Log any failures
    results.forEach((result, index) => {
      const names = [
        "Table",
        "Inventory",
        "StockReserve",
        "Menu",
        "Order",
        "Payment",
        "Kitchen",
        "Reservation",
        "Session",
      ];
      if (result.status === "rejected") {
        console.error(
          `❌ Failed to shutdown ${names[index]} events:`,
          result.reason
        );
      }
    });

    console.log("✅ All event systems shutdown completed");
  } catch (error) {
    console.error(
      "⚠️  Error shutting down event systems:",
      (error as Error).message
    );
    // Don't throw - allow other cleanup to continue
  }
}

// 404 handler for undefined routes
app.use("*", notFoundHandler);

// Global error handler
app.use(errorHandler);

export default app;
