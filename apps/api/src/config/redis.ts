import { injectable, singleton } from "tsyringe";
import Redis from "ioredis";
import config from "./index";
import { RedisError, ConnectionError } from "../common/errors";
import logger from "../common/utils/logger";

// Enhanced interface matching DatabaseService pattern
interface HealthCheckResult {
  status: "healthy" | "unhealthy" | "disconnected";
  message: string;
  latency?: string; // Matching DatabaseService format
  connectionState: string;
}

// Comprehensive metrics interface
interface RedisMetrics {
  activeConnections: number;
  totalConnections: number;
  databaseSize: string;
  uptime: string;
  memoryUsage: string;
  serverVersion: string;
  keyspaceHits: number;
  keyspaceMisses: number;
  operationsPerSecond: number;
}

@singleton()
@injectable()
class RedisService {
  private redis: Redis | null;
  private isConnected: boolean;
  private isConnecting: boolean;
  private connectionPromise: Promise<Redis> | null;
  private heartbeatInterval: NodeJS.Timeout | null;

  constructor() {
    this.redis = null;
    this.isConnected = false;
    this.isConnecting = false;
    this.connectionPromise = null;
    this.heartbeatInterval = null;
  }

  /**
   * Establish connection to Redis server with comprehensive error handling
   * Thread-safe singleton pattern with promise caching
   */
  async connect(): Promise<Redis> {
    // Return existing connection if already established
    if (this.isConnected && this.redis) {
      return this.redis;
    }

    // Return pending connection promise if connection in progress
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

  /**
   * Get Redis client instance - primary access method
   * Throws error if not connected, ensuring safe usage
   */
  getRedisClient(): Redis {
    if (!this.isConnected || !this.redis) {
      throw new RedisError(
        "getRedisClient",
        new Error("Redis not connected. Call connect() first.")
      );
    }
    return this.redis;
  }

  /**
   * Alternative getter method for consistency with DatabaseService
   * Provides same functionality as getRedisClient()
   */
  getConnection(): Redis {
    if (!this.isConnected || !this.redis) {
      throw new RedisError(
        "getConnection",
        new Error("Redis not connected. Call connect() first.")
      );
    }
    return this.redis;
  }

  /**
   * Internal method to perform actual Redis connection
   * Handles all connection logic, validation, and error management
   */
  private async _performConnection(): Promise<Redis> {
    try {
      // Comprehensive configuration validation
      if (!config.redis.host || config.redis.host.trim() === "") {
        throw new Error("Redis host is empty or not configured");
      }

      if (!config.redis.port || config.redis.port <= 0) {
        throw new Error("Redis port is invalid or not configured");
      }

      if (!config.redis.password || config.redis.password.trim() === "") {
        throw new Error("Redis password is empty or not configured");
      }

      // Enhanced Redis connection configuration
      const redisOptions = {
        host: config.redis.host,
        port: config.redis.port,
        username: config.redis.username,
        password: config.redis.password,
        ...config.redis.options,
        lazyConnect: true, // Manual connection control
        retryDelayOnFailover: 100,
        maxRetriesPerRequest: 3,
        connectTimeout: 10000,
        commandTimeout: 5000,
      };

      logger.info("Attempting Redis connection", {
        host: redisOptions.host,
        port: redisOptions.port,
        username: redisOptions.username,
        passwordConfigured: !!redisOptions.password,
      });

      this.redis = new Redis(redisOptions);

      // Register comprehensive event listeners
      this._registerEventListeners();

      // Connection timeout management
      const connectionTimeout = setTimeout(() => {
        throw new Error("Redis connection timeout after 10 seconds");
      }, 10000);

      try {
        // Establish connection
        await this.redis.connect();
        clearTimeout(connectionTimeout);
      } catch (error) {
        clearTimeout(connectionTimeout);
        throw error;
      }

      // Verify connection functionality with comprehensive testing
      const connectionTest = await this._testConnection();
      if (!connectionTest) {
        throw new Error("Redis connection test failed");
      }

      logger.info("Redis connected successfully", {
        database: "Redis",
        connectionState: "connected",
        status: this.redis.status,
      });

      return this.redis;
    } catch (error) {
      logger.logError(error as Error, {
        context: "redis_connection",
        host: config.redis.host ? "***configured***" : "***missing***",
        port: config.redis.port || "***missing***",
      });

      // Comprehensive cleanup on connection failure
      if (this.redis) {
        try {
          await this.redis.disconnect();
        } catch (cleanupError) {
          logger.warn("Error during Redis cleanup after connection failure", {
            error: (cleanupError as Error).message,
          });
        }
        this.redis = null;
      }

      throw new ConnectionError("Redis", error);
    }
  }

  /**
   * Comprehensive connection testing to ensure Redis functionality
   * Tests multiple operations to verify complete connectivity
   */
  private async _testConnection(): Promise<boolean> {
    try {
      if (!this.redis) {
        return false;
      }

      // Test 1: Basic ping
      const pingResult = await this.redis.ping();
      if (pingResult !== "PONG") {
        logger.warn("Redis ping test failed", { result: pingResult });
        return false;
      }

      // Test 2: Write/Read/Delete operations
      const testKey = `connection_test:${Date.now()}`;
      const testValue = {
        timestamp: Date.now(),
        test: "connection_verification",
      };

      await this.redis.setex(testKey, 5, JSON.stringify(testValue));
      const retrievedValue = await this.redis.get(testKey);
      await this.redis.del(testKey);

      if (
        !retrievedValue ||
        JSON.parse(retrievedValue).test !== testValue.test
      ) {
        logger.warn("Redis operation test failed", { testKey });
        return false;
      }

      // Test 3: Server info accessibility
      const serverInfo = await this.redis.info("server");
      if (!serverInfo) {
        logger.warn("Redis server info test failed");
        return false;
      }

      return true;
    } catch (error) {
      logger.warn("Redis connection test failed", {
        error: (error as Error).message,
      });
      return false;
    }
  }

  /**
   * Register comprehensive event listeners for connection monitoring
   * Provides detailed logging and state management
   */
  private _registerEventListeners(): void {
    if (!this.redis) return;

    this.redis.on("ready", () => {
      logger.info("Redis connection established and ready");
      this.isConnected = true;
    });

    this.redis.on("error", (error: Error) => {
      logger.logError(error, {
        context: "redis_connection_error",
        connectionState: this.redis?.status || "unknown",
      });
      this.isConnected = false;
    });

    this.redis.on("close", () => {
      logger.warn("Redis connection closed", {
        wasConnected: this.isConnected,
        connectionState: "closed",
      });
      this.isConnected = false;
      this._stopHeartbeat();
    });

    this.redis.on("reconnecting", (ms: number) => {
      logger.info(`Redis attempting reconnection in ${ms}ms`, {
        connectionState: "reconnecting",
        delay: ms,
      });
      this.isConnected = false;
    });

    this.redis.on("end", () => {
      logger.info("Redis connection ended", {
        connectionState: "ended",
      });
      this.isConnected = false;
      this._stopHeartbeat();
    });

    this.redis.on("connect", () => {
      logger.info("Redis socket connected", {
        connectionState: "socket_connected",
      });
    });
  }

  /**
   * Start heartbeat monitoring to detect connection issues
   * Proactive monitoring prevents silent connection failures
   */
  private _startHeartbeat(): void {
    this._stopHeartbeat();
    this.heartbeatInterval = setInterval(async () => {
      try {
        if (this.redis && this.isConnected) {
          const start = Date.now();
          await this.redis.ping();
          const latency = Date.now() - start;

          // Log slow heartbeat responses for monitoring
          if (latency > 1000) {
            logger.warn("Slow Redis heartbeat response", {
              latency: `${latency}ms`,
              context: "redis_heartbeat_slow",
            });
          }
        }
      } catch (error) {
        logger.warn("Redis heartbeat failed", {
          error: (error as Error).message,
          context: "redis_heartbeat_failure",
        });
        this.isConnected = false;
      }
    }, 30000); // Check every 30 seconds
  }

  private _stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  /**
   * Enhanced set operation with comprehensive error handling
   * Supports TTL and automatic serialization
   */
  async set(
    key: string,
    value: any,
    ttlSeconds: number | null = null
  ): Promise<boolean> {
    try {
      if (!this.isConnected || !this.redis) {
        throw new RedisError("set", new Error("Redis not connected"));
      }

      const serializedValue = JSON.stringify(value);

      if (ttlSeconds && ttlSeconds > 0) {
        await this.redis.setex(key, ttlSeconds, serializedValue);
      } else {
        await this.redis.set(key, serializedValue);
      }

      return true;
    } catch (error) {
      logger.logError(error as Error, {
        context: "redis_set_operation",
        key: key.substring(0, 50) + "...", // Log truncated key for debugging
      });

      if (error instanceof RedisError) {
        throw error;
      }
      throw new RedisError("set", error);
    }
  }

  /**
   * Enhanced get operation with automatic deserialization
   * Returns typed results with proper error handling
   */
  async get<T>(key: string): Promise<T | null> {
    try {
      if (!this.isConnected || !this.redis) {
        throw new RedisError("get", new Error("Redis not connected"));
      }

      const value = await this.redis.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.logError(error as Error, {
        context: "redis_get_operation",
        key: key.substring(0, 50) + "...",
      });

      if (error instanceof RedisError) {
        throw error;
      }
      throw new RedisError("get", error);
    }
  }

  /**
   * Enhanced delete operation with result confirmation
   */
  async del(key: string): Promise<boolean> {
    try {
      if (!this.isConnected || !this.redis) {
        throw new RedisError("del", new Error("Redis not connected"));
      }

      const result = await this.redis.del(key);
      return result > 0;
    } catch (error) {
      logger.logError(error as Error, {
        context: "redis_del_operation",
        key: key.substring(0, 50) + "...",
      });

      if (error instanceof RedisError) {
        throw error;
      }
      throw new RedisError("del", error);
    }
  }

  /**
   * Check key existence
   */
  async exists(key: string): Promise<boolean> {
    try {
      if (!this.isConnected || !this.redis) {
        throw new RedisError("exists", new Error("Redis not connected"));
      }

      const result = await this.redis.exists(key);
      return result === 1;
    } catch (error) {
      logger.logError(error as Error, {
        context: "redis_exists_operation",
        key: key.substring(0, 50) + "...",
      });

      if (error instanceof RedisError) {
        throw error;
      }
      throw new RedisError("exists", error);
    }
  }

  async setIfNotExists(
    key: string,
    value: any,
    ttlSeconds: number
  ): Promise<boolean> {
    try {
      if (!this.isConnected || !this.redis) {
        throw new RedisError(
          "setIfNotExists",
          new Error("Redis not connected")
        );
      }

      const serializedValue = JSON.stringify(value);

      const result = await this.redis.setnx(key, serializedValue);
      if (result === 1) {
        await this.redis.expire(key, ttlSeconds);
        return true;
      }
      return false;
    } catch (error) {
      logger.logError(error as Error, {
        context: "redis_setnx_operation",
        key: key.substring(0, 50) + "...",
      });

      if (error instanceof RedisError) {
        throw error;
      }
      throw new RedisError("setIfNotExists", error);
    }
  }

  /**
   * Execute raw Redis commands with error handling
   * Provides direct access to Redis functionality
   */
  async executeCommand<T = any>(command: string, ...args: any[]): Promise<T> {
    if (!this.isConnected || !this.redis) {
      throw new RedisError(
        "executeCommand",
        new Error("Redis not connected. Call connect() first.")
      );
    }

    try {
      const result = await (this.redis as any).call(command, ...args);
      return result as T;
    } catch (error) {
      logger.logError(error as Error, {
        context: "redis_raw_command_execution",
        command: command,
        argsCount: args.length,
      });
      throw new RedisError("executeCommand", error);
    }
  }

  /**
   * Pipeline operations for batch processing
   * Enables efficient multiple operations
   */
  async pipeline(
    operations: Array<{ command: string; args: any[] }>
  ): Promise<any[]> {
    if (!this.isConnected || !this.redis) {
      throw new RedisError(
        "pipeline",
        new Error("Redis not connected. Call connect() first.")
      );
    }

    try {
      const pipeline = this.redis.pipeline();

      for (const op of operations) {
        (pipeline as any)[op.command](...op.args);
      }

      const results = await pipeline.exec();
      return results || [];
    } catch (error) {
      logger.logError(error as Error, {
        context: "redis_pipeline_execution",
        operationsCount: operations.length,
      });
      throw new RedisError("pipeline", error);
    }
  }

  /**
   * Graceful disconnect with comprehensive cleanup
   */
  async disconnect(): Promise<void> {
    this._stopHeartbeat();

    if (this.redis) {
      try {
        await this.redis.quit();
        console.log("Redis disconnected gracefully");
      } catch (error) {
        logger.warn("Error during Redis graceful disconnect", {
          error: (error as Error).message,
        });
        // Force disconnect if quit fails
        this.redis.disconnect();
      }

      this.redis = null;
    }

    // Reset all connection state
    this.isConnected = false;
    this.isConnecting = false;
    this.connectionPromise = null;
  }

  /**
   * Comprehensive health check matching DatabaseService pattern
   * Provides detailed connection and performance information
   */
  async healthCheck(): Promise<HealthCheckResult> {
    try {
      if (!this.redis || !this.isConnected) {
        return {
          status: "disconnected",
          message: "Not connected to Redis",
          connectionState: "disconnected",
        };
      }

      if (this.redis.status !== "ready") {
        return {
          status: "unhealthy",
          message: `Redis status: ${this.redis.status}`,
          connectionState: this.redis.status,
        };
      }

      const start = Date.now();

      // Test basic connectivity
      await this.redis.ping();

      // Get additional Redis info for comprehensive health check
      const serverInfo = await this.redis.info("server");
      const redisVersionMatch = serverInfo.match(/redis_version:([^\r\n]+)/);
      const redisVersion = redisVersionMatch ? redisVersionMatch[1] : "unknown";

      const latency = Date.now() - start;

      return {
        status: "healthy",
        message: `Connected to Redis server version ${redisVersion}`,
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

  /**
   * Comprehensive metrics gathering matching DatabaseService pattern
   * Provides detailed Redis server statistics and performance data
   */
  async getMetrics(): Promise<RedisMetrics> {
    if (!this.isConnected || !this.redis) {
      throw new RedisError(
        "getMetrics",
        new Error("Redis not connected. Call connect() first.")
      );
    }

    try {
      // Gather comprehensive Redis server information
      const [serverInfo, clientsInfo, memoryInfo, statsInfo, keyspaceInfo] =
        await Promise.all([
          this.redis.info("server"),
          this.redis.info("clients"),
          this.redis.info("memory"),
          this.redis.info("stats"),
          this.redis.info("keyspace"),
        ]);

      // Parse server info
      const parseRedisInfo = (infoString: string): Record<string, string> => {
        const result: Record<string, string> = {};
        const lines = infoString.split("\r\n");

        for (const line of lines) {
          if (line.includes(":") && !line.startsWith("#")) {
            const [key, value] = line.split(":");
            result[key.trim()] = value.trim();
          }
        }
        return result;
      };

      const serverData = parseRedisInfo(serverInfo);
      const clientsData = parseRedisInfo(clientsInfo);
      const memoryData = parseRedisInfo(memoryInfo);
      const statsData = parseRedisInfo(statsInfo);
      const keyspaceData = parseRedisInfo(keyspaceInfo);

      // Calculate total keys across all databases
      let totalKeys = 0;
      for (const key in keyspaceData) {
        if (key.startsWith("db")) {
          const match = keyspaceData[key].match(/keys=(\d+)/);
          if (match) {
            totalKeys += parseInt(match[1], 10);
          }
        }
      }

      // Calculate operations per second (approximate)
      const totalCommandsProcessed = parseInt(
        statsData["total_commands_processed"] || "0",
        10
      );
      const uptimeInSeconds = parseInt(
        serverData["uptime_in_seconds"] || "0",
        10
      );
      const operationsPerSecond =
        uptimeInSeconds > 0
          ? Math.round(totalCommandsProcessed / uptimeInSeconds)
          : 0;

      return {
        activeConnections: parseInt(
          clientsData["connected_clients"] || "0",
          10
        ),
        totalConnections: parseInt(clientsData["connected_clients"] || "0", 10), // Redis doesn't distinguish like PostgreSQL
        databaseSize: `${totalKeys} keys`,
        uptime: `${uptimeInSeconds} seconds`,
        memoryUsage:
          memoryData["used_memory_human"] || memoryData["used_memory"] || "0B",
        serverVersion: serverData["redis_version"] || "unknown",
        keyspaceHits: parseInt(statsData["keyspace_hits"] || "0", 10),
        keyspaceMisses: parseInt(statsData["keyspace_misses"] || "0", 10),
        operationsPerSecond,
      };
    } catch (error) {
      logger.warn("Failed to get Redis metrics", {
        error: (error as Error).message,
        context: "redis_metrics_collection",
      });
      throw new RedisError("getMetrics", error);
    }
  }
}

// Export singleton instance
export default RedisService;
