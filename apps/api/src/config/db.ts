import { injectable, singleton } from "tsyringe";
import { Prisma, PrismaClient } from "../../prisma/generated/prisma/client";
import config from "./index";
import logger from "../common/utils/logger";
import {
  AppError,
  ConnectionError,
  DatabaseError,
} from "../common/errors/index";

interface HealthCheckResult {
  status: "healthy" | "unhealthy" | "disconnected";
  message: string;
  latency?: string;
  connectionState: string;
}

@singleton()
@injectable()
class DatabaseService {
  private prisma: PrismaClient | null;
  private isConnected: boolean;
  private isConnecting: boolean;
  private connectionPromise: Promise<PrismaClient> | null;
  private heartbeatInterval: NodeJS.Timeout | null;

  constructor() {
    this.prisma = null;
    this.isConnected = false;
    this.isConnecting = false;
    this.connectionPromise = null;
    this.heartbeatInterval = null;
  }

  async connect(): Promise<PrismaClient> {
    // Thread-safe singleton with promise caching
    if (this.isConnected && this.prisma) {
      return this.prisma;
    }

    if (this.isConnecting && this.connectionPromise) {
      return this.connectionPromise;
    }

    this.isConnecting = true;
    this.connectionPromise = this._performConnection();

    try {
      const client = await this.connectionPromise;
      this.isConnected = true;
      this.isConnecting = false;
      this._startHeartbeat();
      return client;
    } catch (error) {
      this.isConnecting = false;
      this.connectionPromise = null;
      throw error;
    }
  }

  getPrismaClient(): PrismaClient {
    if (!this.isConnected || !this.prisma) {
      throw new DatabaseError("Database not connected. call connect() first");
    }

    return this.prisma;
  }

  private async _performConnection(): Promise<PrismaClient> {
    try {
      // Validate config first
      if (!config.database.uri || config.database.uri.trim() === "") {
        throw new Error("Database URI is empty or not configured");
      }

      // Basic PostgreSQL URI format validation
      if (
        !config.database.uri.startsWith("postgresql://") &&
        !config.database.uri.startsWith("postgres://")
      ) {
        throw new Error("Invalid PostgreSQL URI format");
      }

      // Create Prisma client with configuration
      this.prisma = new PrismaClient({
        datasources: {
          db: {
            url: config.database.uri,
          },
        },
        log: [
          { level: "error", emit: "event" },
          { level: "warn", emit: "event" },
          { level: "info", emit: "event" },
        ],
      });

      // Set up event listeners
      this._registerEventListeners();

      // Set connection timeout
      const connectionTimeout = setTimeout(() => {
        throw new Error("Database connection timeout after 10 seconds");
      }, 10000);

      try {
        // Connect to database
        await this.prisma.$connect();
        clearTimeout(connectionTimeout);
      } catch (error) {
        clearTimeout(connectionTimeout);
        throw error;
      }

      // Verify connection is actually working with a real operation
      const connectionTest = await this._testConnection();
      if (!connectionTest) {
        throw new Error("Database connection test failed");
      }

      logger.info("Database connected successfully", {
        database: "PostgreSQL",
        connectionState: "connected",
      });

      return this.prisma;
    } catch (error) {
      logger.logError(error as Error, {
        context: "database_connection",
        uri: config.database.uri ? "***configured***" : "***missing***",
      });

      // Clean up on failure
      if (this.prisma) {
        try {
          await this.prisma.$disconnect();
        } catch (closeError) {
          logger.warn("Error disconnecting failed connection", {
            error: (closeError as Error).message,
          });
        }
        this.prisma = null;
      }

      throw new ConnectionError("Database", error);
    }
  }

  private async _testConnection(): Promise<boolean> {
    try {
      if (!this.prisma) {
        return false;
      }

      // Test with actual database operation - PostgreSQL ping equivalent
      await this.prisma.$queryRaw`SELECT 1`;

      // Additional test: check database info
      const result = await this.prisma.$queryRaw<Array<{ version: string }>>`
        SELECT version() as version
      `;

      if (result.length > 0) {
        logger.info("PostgreSQL version", { version: result[0].version });
      }

      return true;
    } catch (error) {
      logger.warn("Database connection test failed", {
        error: (error as Error).message,
      });
      return false;
    }
  }

  private _registerEventListeners(): void {
    if (!this.prisma) return;

    (this.prisma as any).$on(
      "error",
      (e: { message: string; target: string }) => {
        logger.logError(new Error(e.message), {
          context: "prisma_error",
          target: e.target,
        });

        if (
          e.message.includes("Connection terminated") ||
          e.message.includes("ECONNRESET") ||
          e.message.includes("server closed the connection unexpectedly") ||
          e.message.includes("Connection refused")
        ) {
          this.isConnected = false;
          logger.warn(
            "Prisma connection marked as disconnected due to fatal error",
            {
              message: e.message,
            }
          );
        }
      }
    );

    (this.prisma as any).$on(
      "warn",
      (e: { message: string; target: string }) => {
        logger.warn("Prisma warning", {
          message: e.message,
          target: e.target,
        });
      }
    );

    (this.prisma as any).$on(
      "info",
      (e: { message: string; target: string }) => {
        logger.info("Prisma info", {
          message: e.message,
          target: e.target,
        });
      }
    );
  }

  private _startHeartbeat(): void {
    this._stopHeartbeat();
    this.heartbeatInterval = setInterval(async () => {
      try {
        if (this.isConnected && this.prisma) {
          await this.prisma.$queryRaw`SELECT 1`;
        }
      } catch (error) {
        logger.warn("Database heartbeat failed", {
          error: (error as Error).message,
          context: "database_heartbeat",
        });
        this.isConnected = false;
      }
    }, 30000);
  }

  private _stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  async disconnect(): Promise<void> {
    this._stopHeartbeat();
    if (this.prisma) {
      try {
        await this.prisma.$disconnect();
        console.log("Database disconnected");
      } catch (error) {
        logger.warn("Error during database disconnect", {
          error: (error as Error).message,
        });
      }
      this.prisma = null;
    }
    this.isConnected = false;
    this.isConnecting = false;
    this.connectionPromise = null;
  }

  getConnection(): PrismaClient {
    if (!this.isConnected || !this.prisma) {
      throw new DatabaseError("Database not connected. Call connect() first.");
    }
    return this.prisma;
  }

  async healthCheck(): Promise<HealthCheckResult> {
    try {
      if (!this.prisma || !this.isConnected) {
        return {
          status: "disconnected",
          message: "Not connected to database",
          connectionState: "disconnected",
        };
      }

      const start = Date.now();

      // Test basic connectivity
      await this.prisma.$queryRaw`SELECT 1`;

      // Get additional database info
      const dbInfo = await this.prisma.$queryRaw<
        Array<{
          current_database: string;
          current_user: string;
          inet_server_addr: string;
          inet_server_port: number;
        }>
      >`
        SELECT 
          current_database(),
          current_user,
          inet_server_addr(),
          inet_server_port()
      `;

      const latency = Date.now() - start;

      return {
        status: "healthy",
        message: `Connected to PostgreSQL database: ${
          dbInfo[0]?.current_database || "unknown"
        }`,
        latency: `${latency}ms`,
        connectionState: "connected",
      };
    } catch (error) {
      return {
        status: "unhealthy",
        message: (error as Error).message,
        connectionState: "error",
      };
    }
  }

  // Additional helper method untuk raw queries
  async executeRawQuery<T = any>(query: string, params?: any[]): Promise<T> {
    if (!this.isConnected || !this.prisma) {
      throw new DatabaseError("Database not connected. Call connect() first.");
    }

    try {
      let result: any;
      if (params && params.length > 0) {
        result = await this.prisma.$queryRawUnsafe(query, ...params);
      } else {
        result = await this.prisma.$queryRawUnsafe(query);
      }
      // Fix: Return result as T dengan type assertion
      return result as T;
    } catch (error) {
      logger.logError(error as Error, {
        context: "raw_query_execution",
        query: query.substring(0, 100) + "...", // Log first 100 chars for debugging
      });
      throw new DatabaseError("Raw query execution failed", error);
    }
  }

  // Helper method untuk transactions
  async transaction<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
    options?: {
      maxWait?: number;
      timeout?: number;
      isolationLevel?: Prisma.TransactionIsolationLevel;
    }
  ): Promise<T> {
    if (!this.isConnected || !this.prisma) {
      throw new DatabaseError("Database not connected. Call connect() first.");
    }

    try {
      return await this.prisma.$transaction(fn, options);
    } catch (error) {
      // If it's an operational error (business logic), pass it through unchanged
      if (error instanceof AppError && error.isOperational) {
        throw error;
      }

      // Only wrap actual database/infrastructure errors
      logger.logError(error as Error, {
        context: "transaction_execution",
      });
      throw new DatabaseError("Transaction execution failed", error);
    }
  }

  // Method untuk mendapatkan database metrics
  async getMetrics(): Promise<{
    activeConnections: number;
    totalConnections: number;
    databaseSize: string;
    uptime: string;
  }> {
    if (!this.isConnected || !this.prisma) {
      throw new DatabaseError("Database not connected. Call connect() first.");
    }

    try {
      const [connectionStats, dbSize, uptime] = await Promise.all([
        this.prisma.$queryRaw<Array<{ active: bigint; total: bigint }>>`
          SELECT 
            COUNT(*) FILTER (WHERE state = 'active') as active,
            COUNT(*) as total
          FROM pg_stat_activity 
          WHERE datname = current_database()
        `,
        this.prisma.$queryRaw<Array<{ size: string }>>`
          SELECT pg_size_pretty(pg_database_size(current_database())) as size
        `,
        this.prisma.$queryRaw<Array<{ uptime: bigint }>>`
          SELECT 
            EXTRACT(EPOCH FROM (now() - pg_postmaster_start_time()))::bigint as uptime
        `,
      ]);

      return {
        activeConnections: Number(connectionStats[0]?.active || 0n),
        totalConnections: Number(connectionStats[0]?.total || 0n),
        databaseSize: dbSize[0]?.size || "unknown",
        uptime: `${Number(uptime[0]?.uptime || 0n)} seconds`,
      };
    } catch (error) {
      logger.warn("Failed to get database metrics", {
        error: (error as Error).message,
      });
      throw new DatabaseError("Failed to retrieve database metrics", error);
    }
  }
}

// Export singleton instance
export default DatabaseService;
