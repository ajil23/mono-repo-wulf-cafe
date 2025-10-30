import "reflect-metadata";
import app, { initializeEventSystems, shutdownEventSystems } from "./app";
import config from "./config/index";
import logger from "./common/utils/logger";
import { container } from "tsyringe";
import { EventBus } from "./common/utils/eventBus/EventBus";
import { initializeSocketIO, SocketService } from "./common/socket";

import DatabaseServise from "./config/db";
import RedisService from "./config/redis";
import { bullBoardManager } from "./config/bullBoard";

// Flag to track if shutdown is in progress
let isShuttingDown = false;

async function startServer() {
  const db = container.resolve(DatabaseServise);
  const redis = container.resolve(RedisService);

  try {
    logger.info("Starting server initialization...");

    // Initialize database connection with proper error handling
    logger.info("Connecting to PostgreSQL database...");
    try {
      await db.connect();
      logger.info("✅ PostgreSQL database connected successfully");

      // Log database health status
      const healthCheck = await db.healthCheck();
      logger.info("Database health check:", {
        status: healthCheck.status,
        message: healthCheck.message,
        latency: healthCheck.latency,
      });

      // Log database metrics (optional, for monitoring)
      try {
        const metrics = await db.getMetrics();
        logger.info("Database metrics:", {
          activeConnections: metrics.activeConnections,
          totalConnections: metrics.totalConnections,
          databaseSize: metrics.databaseSize,
        });
      } catch (metricsError) {
        logger.warn("Could not retrieve database metrics:", {
          error: (metricsError as Error).message,
        });
      }
    } catch (dbError) {
      logger.logError(dbError as Error, {
        context: "database_connection_startup",
      });
      throw new Error(
        `Database connection failed: ${(dbError as Error).message}`
      );
    }

    // Initialize Redis connection with proper error handling
    logger.info("Connecting to Redis server...");
    try {
      await redis.connect();
      logger.info("✅ Redis server connected successfully");

      // Log Redis health status
      const redisHealthCheck = await redis.healthCheck();
      logger.info("Redis health check:", {
        status: redisHealthCheck.status,
        message: redisHealthCheck.message,
        latency: redisHealthCheck.latency,
        connectionState: redisHealthCheck.connectionState,
      });

      // Log Redis metrics (optional, for monitoring)
      try {
        const redisMetrics = await redis.getMetrics();
        logger.info("Redis metrics:", {
          activeConnections: redisMetrics.activeConnections,
          totalConnections: redisMetrics.totalConnections,
          databaseSize: redisMetrics.databaseSize,
          uptime: redisMetrics.uptime,
          memoryUsage: redisMetrics.memoryUsage,
          serverVersion: redisMetrics.serverVersion,
          operationsPerSecond: redisMetrics.operationsPerSecond,
        });
      } catch (metricsError) {
        logger.warn("Could not retrieve Redis metrics:", {
          error: (metricsError as Error).message,
        });
      }

      // ===============================================
      // INITIALIZE BULL BOARD (async, non-blocking)
      // ===============================================
      bullBoardManager.initialize().catch((err) => {
        logger.logError(err as Error, { context: "bull_board_initialization" });
        logger.warn(
          "⚠️ Bull Board initialization failed, dashboard unavailable"
        );
      });
    } catch (redisError) {
      logger.logError(redisError as Error, {
        context: "redis_connection_startup",
      });
      throw new Error(
        `Redis connection failed: ${(redisError as Error).message}`
      );
    }

    const server = app.listen(config.api.port, config.api.host, () => {
      logger.info(
        `🚀 Server running on http://${config.api.host}:${config.api.port} in ${config.env} mode`
      );
      logger.info(
        `🩺 Health check available at http://${config.api.host}:${config.api.port}/health`
      );
      logger.logBusinessLogic("server_started", {
        host: config.api.host,
        port: config.api.port,
        environment: config.env,
        serviceName: config.serviceName,
        version: config.version,
      });
    });

    // Initialize Socket.IO service after server creation but before event systems
    logger.info("Initializing Socket.IO service...");
    const socketService = initializeSocketIO(server);
    logger.info("✅ Socket.IO service initialized successfully");

    // Server configuration
    server.timeout = 30000; // 30 seconds
    server.keepAliveTimeout = 65000; // 65 seconds
    server.headersTimeout = 66000; // 66 seconds

    // ===============================================
    // INITIALIZE EVENT SYSTEMS AFTER SOCKET.IO
    // ===============================================
    try {
      logger.info("Initializing event systems with BullMQ...");

      // Wait a moment for Redis connection to be fully stable
      await new Promise((resolve) => setTimeout(resolve, 1000));

      initializeEventSystems();

      logger.info(
        "✅ Event systems initialized successfully with BullMQ backend"
      );
    } catch (eventError) {
      logger.logError(eventError as Error, {
        context: "event_systems_initialization_startup",
      });

      // Don't throw here - let system start with fallback event handling
      logger.warn("Event systems will run in fallback mode");
    }

    // Graceful shutdown handler
    const gracefulShutdown = async (signal: string) => {
      // Prevent multiple shutdown attempts
      if (isShuttingDown) {
        console.log("Shutdown already in progress, ignoring signal:", signal);
        return;
      }
      isShuttingDown = true;

      console.log(`\n${signal} received, shutting down gracefully...`);

      try {
        // ===============================================
        // STEP 1: Close HTTP server
        // ===============================================
        console.log("Closing HTTP server...");
        try {
          await new Promise<void>((resolve, reject) => {
            server.close((err) => {
              if (err) reject(err);
              else resolve();
            });
          });
          console.log("✅ HTTP server closed successfully");
        } catch (serverError) {
          console.warn(
            "⚠️  Error closing HTTP server:",
            (serverError as Error).message
          );
        }

        // ===============================================
        // STEP 2: Close Socket.IO service first
        // ===============================================
        console.log("Closing Socket.IO service...");
        try {
          const socketService = container.resolve(SocketService);
          await socketService.close();
          console.log("✅ Socket.IO service closed successfully");
        } catch (socketError) {
          console.warn(
            "⚠️  Error closing Socket.IO:",
            (socketError as Error).message
          );
        }

        // ===============================================
        // STEP 3: Shutdown all event systems/workers
        // ===============================================
        console.log("Shutting down event systems...");
        try {
          await shutdownEventSystems();
          console.log("✅ Event systems shut down successfully");
        } catch (eventShutdownError) {
          console.warn(
            "⚠️  Error shutting down event systems:",
            (eventShutdownError as Error).message
          );
        }

        // ===============================================
        // STEP 4: Close EventBus (BullMQ queues)
        // ===============================================
        console.log("Closing EventBus resources...");
        try {
          const eventBus = container.resolve(EventBus);
          await eventBus.close();
          console.log("✅ EventBus resources closed successfully");
        } catch (eventBusError) {
          console.warn(
            "⚠️  Error closing EventBus:",
            (eventBusError as Error).message
          );
        }

        // ===============================================
        // STEP 5: Close Redis connections
        // ===============================================
        console.log("Closing Redis connections...");
        try {
          await redis.disconnect();
          console.log("✅ Redis connections closed successfully");
        } catch (redisError) {
          console.error(
            "❌ Error closing Redis:",
            (redisError as Error).message
          );
        }

        // ===============================================
        // STEP 6: Close database connections
        // ===============================================
        console.log("Closing database connections...");
        try {
          await db.disconnect();
          console.log("✅ Database connections closed successfully");
        } catch (dbError) {
          console.error(
            "❌ Error closing database:",
            (dbError as Error).message
          );
        }

        // ===============================================
        // STEP 7: Flush and close Winston logger (last step)
        // ===============================================
        console.log("Flushing logs before exit...");
        try {
          logger.end();
          logger.on("finish", () => {
            console.log("✅ Graceful shutdown completed");
            process.exit(0);
          });
        } catch (loggerError) {
          console.error(
            "⚠️  Error flushing logs:",
            (loggerError as Error).message
          );
          process.exit(0);
        }
      } catch (error) {
        console.error(
          "❌ Error during graceful shutdown:",
          (error as Error).message
        );
        process.exit(1);
      }

      // Force shutdown after timeout
      setTimeout(() => {
        console.error("❌ Forced shutdown after timeout");
        process.exit(1);
      }, 10000); // 10 seconds timeout
    };

    // Process signal handlers
    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));
    process.on("SIGUSR2", () => gracefulShutdown("SIGUSR2")); // nodemon restart

    // Error handlers - use console.log to avoid logger stream issues
    process.on("unhandledRejection", (reason: any, promise: Promise<any>) => {
      if (isShuttingDown) {
        console.error("Unhandled rejection during shutdown (ignored):", reason);
        return;
      }

      console.error("Unhandled Promise Rejection:", reason);
      try {
        logger.error("Unhandled Promise Rejection:", { reason, promise });
        logger.logSecurity("unhandled_rejection", {
          reason: reason?.toString() || "unknown",
          stack: reason?.stack || "no stack trace",
        });
      } catch (err) {
        // Ignore logger errors
      }
    });

    process.on("uncaughtException", (error: Error) => {
      if (isShuttingDown) {
        console.error(
          "Uncaught exception during shutdown (ignored):",
          error.message
        );
        return;
      }

      console.error("Uncaught Exception:", error);
      try {
        logger.logError(error, {
          context: "uncaught_exception",
        });
        logger.logSecurity("uncaught_exception", {
          message: error.message,
          stack: error.stack,
        });
      } catch (err) {
        // Ignore logger errors
      }
      gracefulShutdown("UNCAUGHT_EXCEPTION");
    });

    // Handle database connection issues during runtime
    const handleDatabaseReconnection = async () => {
      if (isShuttingDown) return;

      try {
        const healthCheck = await db.healthCheck();
        if (healthCheck.status !== "healthy") {
          logger.warn(
            "Database connection unhealthy, attempting reconnection...",
            {
              status: healthCheck.status,
              message: healthCheck.message,
            }
          );

          await db.disconnect();
          await db.connect();

          logger.info("Database reconnection successful");
        }
      } catch (error) {
        logger.logError(error as Error, {
          context: "database_reconnection_failed",
        });
      }
    };

    // Handle Redis connection issues during runtime
    const handleRedisReconnection = async () => {
      if (isShuttingDown) return;

      try {
        const healthCheck = await redis.healthCheck();
        if (healthCheck.status !== "healthy") {
          logger.warn(
            "Redis connection unhealthy, attempting reconnection...",
            {
              status: healthCheck.status,
              message: healthCheck.message,
            }
          );

          await redis.disconnect();
          await redis.connect();

          logger.info("Redis reconnection successful");

          // Reinitialize event systems after Redis reconnection
          try {
            logger.info(
              "Reinitializing event systems after Redis reconnection..."
            );
            initializeEventSystems();
            logger.info("Event systems reinitialized successfully");
          } catch (eventReinitError) {
            logger.logError(eventReinitError as Error, {
              context:
                "event_systems_reinitialization_after_redis_reconnection",
            });
          }
        }
      } catch (error) {
        logger.logError(error as Error, {
          context: "redis_reconnection_failed",
        });
      }
    };

    // Periodic health checks for both services (every 5 minutes)
    const healthCheckInterval = setInterval(async () => {
      if (isShuttingDown) {
        clearInterval(healthCheckInterval);
        return;
      }

      try {
        // Check database health
        const dbHealthCheck = await db.healthCheck();
        if (dbHealthCheck.status !== "healthy") {
          logger.warn("Database health check failed", {
            status: dbHealthCheck.status,
            message: dbHealthCheck.message,
          });
          await handleDatabaseReconnection();
        }

        // Check Redis health
        const redisHealthCheck = await redis.healthCheck();
        if (redisHealthCheck.status !== "healthy") {
          logger.warn("Redis health check failed", {
            status: redisHealthCheck.status,
            message: redisHealthCheck.message,
          });
          await handleRedisReconnection();
        }
      } catch (error) {
        logger.warn("Health check error", {
          error: (error as Error).message,
        });
      }
    }, 5 * 60 * 1000); // 5 minutes
  } catch (error) {
    console.error("❌ Server startup failed:", (error as Error).message);

    try {
      logger.logError(error as Error, {
        context: "server_startup_failed",
      });
    } catch (err) {
      // Ignore logger errors
    }

    try {
      // Close connections on startup failure
      console.log("Cleaning up connections after startup failure...");

      // Close event systems
      try {
        await shutdownEventSystems();
        console.log("✅ Event systems closed after startup failure");
      } catch (eventShutdownError) {
        console.error(
          "❌ Error closing event systems:",
          (eventShutdownError as Error).message
        );
      }

      // Close EventBus resources on startup failure
      try {
        const eventBus = container.resolve(EventBus);
        await eventBus.close();
        console.log("✅ EventBus resources closed after startup failure");
      } catch (eventBusCloseError) {
        console.error(
          "❌ Error closing EventBus:",
          (eventBusCloseError as Error).message
        );
      }

      // Close Redis first (usually faster)
      try {
        await redis.disconnect();
        console.log("✅ Redis connections closed after startup failure");
      } catch (redisCloseError) {
        console.error(
          "❌ Error closing Redis:",
          (redisCloseError as Error).message
        );
      }

      // Close database connections
      try {
        await db.disconnect();
        console.log("✅ Database connections closed after startup failure");
      } catch (dbCloseError) {
        console.error(
          "❌ Error closing database:",
          (dbCloseError as Error).message
        );
      }
    } catch (closeError) {
      console.error("❌ Error during cleanup:", (closeError as Error).message);
    }

    console.error("❌ Server startup failed. Exiting...");
    process.exit(1);
  }
}

// Start the server
startServer().catch((error) => {
  console.error("Fatal error during startup:", error);
  process.exit(1);
});
